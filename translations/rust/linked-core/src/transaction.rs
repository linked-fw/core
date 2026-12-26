//! Queries that count together or not at all.

use std::any::Any;
use std::fmt;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, OnceLock, Weak};

use futures_util::future::{FutureExt, Shared as SharedFuture};
use serde_json::Value;

use crate::caller::Desk;
use crate::dataset::{
    resolve, BoxFuture, Dataset, DatasetError, Filled, QueryFeature, QueryKind, Request, Target,
    UnresolvedContextError,
};
use crate::query::ExecError;
use crate::storage::{same, Shared, Storage};
use crate::warning::warn_loudly;

/// Queries that count together or not at all: opened by
/// [`LinkedStorage::begin`](crate::LinkedStorage::begin), used with
/// [`exec_on`](crate::Query::exec_on)`(&tx)`, ended by [`commit`](Self::commit) or
/// [`rollback`](Self::rollback).
///
/// A query of it that fails ends it, and everything is taken back, also when the caller goes on after the
/// error. So does one that is not valid, which is not sent. One that needs a context without a value is
/// not sent and changes nothing. Each store it reaches has a
/// transaction of its own, so several stores together are not atomic; the log warns of that, and of a
/// store that supports no transactions and runs the queries at once. Copies are the same
/// transaction.
///
/// **A future that is dropped** before it is done, by a timeout or a `select!`, does not go unseen: a
/// query makes the transaction fail, [`commit`](Self::commit) leaves its outcome
/// [unknown](TransactionState::Unknown), and [`rollback`](Self::rollback) can be called again. A
/// transaction that nobody holds any more is rolled back. That and the rollback after a dropped
/// future are sent by a task of Tokio, for no user; without its runtime the transaction expires in the
/// store.
#[derive(Clone)]
#[must_use = "nothing is stored until the transaction is committed"]
pub struct Transaction(Arc<Inner>);

struct Inner {
    storage: Storage,
    state: Mutex<State>,
}

/// Work that more than one may wait for, each of whom drives it. So nobody waits for a future that
/// its owner no longer polls.
type Work<T> = SharedFuture<BoxFuture<'static, T>>;

struct State {
    phase: TransactionState,
    /// `commit` or `rollback` was called: no query may start after it.
    ending: bool,
    /// `rollback` was called.
    rolling_back: bool,
    /// Everything that could be taken back was.
    taken_back: bool,
    /// A store without transactions carried out a write, which stays.
    kept: bool,
    /// A write or a commit got no clear answer, and may have been carried out.
    unclear: bool,
    /// Why nothing of it may be committed.
    failure: Option<String>,
    stores: Vec<Reached>,
    /// The queries under way, by a number of their own.
    running: Vec<(u64, Work<()>)>,
    started: u64,
}

/// A store that the transaction reached.
#[derive(Clone)]
struct Reached {
    dataset: Shared,
    opening: Work<Result<Place, Unopened>>,
    /// The rollback, once it is needed.
    rollback: Arc<OnceLock<Work<()>>>,
    committed: bool,
}

/// Where the queries of a transaction run in a store.
#[derive(Clone)]
enum Place {
    Transaction(String),
    /// The store has no transactions and runs them at once.
    Direct,
}

/// Why a store opened no transaction. The first who asks gets the error itself.
#[derive(Clone)]
struct Unopened {
    error: Arc<Mutex<Option<DatasetError>>>,
    text: String,
}

impl From<DatasetError> for Unopened {
    fn from(error: DatasetError) -> Self {
        Unopened { text: error.to_string(), error: Arc::new(Mutex::new(Some(error))) }
    }
}

impl From<Unopened> for DatasetError {
    fn from(unopened: Unopened) -> Self {
        lock(&unopened.error).take().unwrap_or_else(|| unopened.text.into())
    }
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl Reached {
    /// Whether it may have a transaction that is still open.
    fn is_left(&self) -> bool {
        let opened = self.opening.peek().is_none_or(|place| matches!(place, Ok(Place::Transaction(_))));
        opened && !self.committed && self.rollback.get().is_none_or(|work| work.peek().is_none())
    }

    /// Rolls back, one time however often it is called.
    async fn roll_back(&self) {
        let work = || {
            let (dataset, opening) = (self.dataset.clone(), self.opening.clone());
            async move {
                let Ok(Place::Transaction(id)) = opening.await else { return };
                if let Err(error) = dataset.rollback(&id).await {
                    log::error!(
                        "Rolling back a transaction in {} failed; it expires there instead: {error}",
                        dataset.name()
                    );
                }
            }
        };
        // Within a query it is for the user of that query, and otherwise for whoever waits here.
        let mut caller = None;
        let work = self.rollback.get_or_init(|| {
            let desk = Desk::current().unwrap_or_else(|| {
                let (desk, own) = Desk::new();
                caller = Some(own);
                desk
            });
            desk.ask_from(work()).boxed().shared()
        });
        match caller {
            Some(caller) => caller.wait_for(work.clone()).await,
            None => work.clone().await,
        }
    }
}

async fn roll_back(stores: Vec<Reached>) {
    for reached in stores.iter().filter(|reached| reached.is_left()) {
        reached.roll_back().await;
    }
}

/// Goes on with work that a dropped future left behind.
fn spawn(work: impl std::future::Future<Output = ()> + Send + 'static) {
    match tokio::runtime::Handle::try_current() {
        Ok(runtime) => drop(runtime.spawn(Desk::of_nobody().ask_from(work))),
        Err(_) => log::debug!(
            "A transaction was left without a rollback, and there is no Tokio runtime to send one: it expires in \
             the store."
        ),
    }
}

/// How far a [`Transaction`] is.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TransactionState {
    /// It takes queries.
    Open,
    /// It takes no more queries, and is not committed or taken back yet: either is under way, or a
    /// query failed or was dropped and the rollback is still to be sent.
    Ending,
    /// It was committed in every store.
    Committed,
    /// Everything was taken back, and nothing it wrote is there.
    RolledBack,
    /// It counts in part: it was committed in some of its stores and not in others, or it was taken
    /// back and a store without transactions keeps what it wrote there. Another part of it may have got
    /// no clear answer: the error of the query or the commit [says](ExecError::outcome_unknown).
    Failed,
    /// A store gave no clear answer to a commit, or one without transactions gave none to a write, or
    /// the future of either was dropped. Whether it was carried out is not known: read what is there.
    Unknown,
}

/// Why a transaction did not do what was asked.
#[derive(Debug)]
#[non_exhaustive]
pub enum TransactionError {
    /// It was used after it ended.
    Ended(String),
    /// It was committed in some of its stores and not in others.
    Partial {
        /// Which stores.
        message: String,
        /// The store that is not among them gave no clear answer, and may have committed too.
        unknown: bool,
        /// What that store said.
        cause: DatasetError,
    },
    /// A store gave no clear answer to a commit or a write that could not be taken back, and may have
    /// carried it out.
    Unknown {
        /// Which store.
        message: String,
        /// What went wrong.
        cause: DatasetError,
    },
}

impl fmt::Display for TransactionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            TransactionError::Ended(message)
            | TransactionError::Partial { message, .. }
            | TransactionError::Unknown { message, .. } => f.write_str(message),
        }
    }
}

impl std::error::Error for TransactionError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            TransactionError::Ended(_) => None,
            TransactionError::Partial { cause, .. } | TransactionError::Unknown { cause, .. } => {
                Some(&**cause)
            }
        }
    }
}

impl State {
    fn is_open(&self) -> bool {
        self.phase == TransactionState::Open && !self.ending && self.failure.is_none()
    }

    /// Nothing can come of it but a rollback, which may not be done.
    fn owes_rollback(&self) -> bool {
        self.failure.is_some() || self.rolling_back
    }

    /// Why it can no longer be committed. The first reason stays.
    fn fail(&mut self, reason: impl Into<String>) {
        if self.phase == TransactionState::Open {
            self.failure.get_or_insert(reason.into());
        }
    }

    fn set_taken_back(&mut self) {
        self.taken_back = true;
        if self.phase == TransactionState::Open {
            self.phase = if self.kept { TransactionState::Failed } else { TransactionState::RolledBack };
        }
    }

    /// A store without transactions carried out a write.
    fn keep(&mut self) {
        self.kept = true;
        if let TransactionState::RolledBack | TransactionState::Unknown = self.phase {
            self.phase = TransactionState::Failed;
        }
    }

    /// Something that cannot be taken back got no clear answer.
    fn lose(&mut self, reason: impl Into<String>) {
        self.fail(reason);
        self.unclear = true;
        let counts = self.kept || self.stores.iter().any(|reached| reached.committed);
        if let TransactionState::Open | TransactionState::RolledBack = self.phase {
            self.phase = if counts { TransactionState::Failed } else { TransactionState::Unknown };
        }
    }

    fn ended(&self, action: &str) -> ExecError {
        let how = match (self.phase, &self.failure) {
            (TransactionState::Open | TransactionState::Ending, None) => {
                "is ending: commit() or rollback() was called".to_owned()
            }
            (TransactionState::Open | TransactionState::Ending, Some(failure)) => {
                format!("failed ({failure})")
            }
            (TransactionState::Committed, _) => "was committed".to_owned(),
            (_, Some(failure)) if self.unclear => {
                format!("ended without a clear answer ({failure}), so its outcome is not known")
            }
            (TransactionState::Failed, _) if !self.taken_back => "failed to commit in every store".to_owned(),
            (_, Some(failure)) => format!("was rolled back after a failed query ({failure})"),
            (_, None) => "was rolled back".to_owned(),
        };
        let stays = match self.taken_back && self.kept {
            true => {
                format!(" What it wrote to {} stays, as that has no transactions.", self.direct().join(", "))
            }
            false => String::new(),
        };
        ExecError::Transaction(TransactionError::Ended(format!(
            "This transaction {how}; you cannot {action} it.{stays}"
        )))
    }

    /// The names of the stores that have no transactions and ran the queries at once.
    fn direct(&self) -> Vec<String> {
        let direct =
            self.stores.iter().filter(|reached| matches!(reached.opening.peek(), Some(Ok(Place::Direct))));
        direct.map(|reached| reached.dataset.name()).collect()
    }
}

impl Drop for Inner {
    fn drop(&mut self) {
        let state = self.state.get_mut().unwrap_or_else(|poisoned| poisoned.into_inner());
        if state.stores.iter().any(Reached::is_left) {
            spawn(roll_back(std::mem::take(&mut state.stores)));
        }
    }
}

/// What to do when a future is dropped before it says that it is done.
struct Unless<F: FnMut()>(Option<F>);

impl<F: FnMut()> Unless<F> {
    fn done(&mut self) {
        self.0 = None;
    }
}

impl<F: FnMut()> Drop for Unless<F> {
    fn drop(&mut self) {
        if let Some(mut dropped) = self.0.take() {
            dropped();
        }
    }
}

impl Transaction {
    pub(crate) fn new(storage: Storage) -> Self {
        let state = State {
            phase: TransactionState::Open,
            ending: false,
            rolling_back: false,
            taken_back: false,
            kept: false,
            unclear: false,
            failure: None,
            stores: Vec::new(),
            running: Vec::new(),
            started: 0,
        };
        Transaction(Arc::new(Inner { storage, state: Mutex::new(state) }))
    }

    fn lock(&self) -> MutexGuard<'_, State> {
        lock(&self.0.state)
    }

    /// How far it is.
    pub fn state(&self) -> TransactionState {
        let state = self.lock();
        match state.phase {
            TransactionState::Open if !state.is_open() => TransactionState::Ending,
            phase => phase,
        }
    }

    /// What the query or the commit that ended it said. Nothing while it is open, and after a commit
    /// or a rollback that was asked for.
    pub fn failed_with(&self) -> Option<String> {
        self.lock().failure.clone()
    }

    /// Commits in every store it reached, one after the other, once the queries under way are done.
    ///
    /// When the first store refuses, all is rolled back and its error comes out. When a later one
    /// does not commit, what the earlier ones committed stays, and that is a
    /// [`TransactionError::Partial`]. When the first store gives no clear answer, it may have committed:
    /// a [`TransactionError::Unknown`], after which only a read tells what is there. So it is when this
    /// future is dropped before it is done.
    pub async fn commit(&self) -> Result<(), ExecError> {
        if !self.start_ending(|state| state.ending = true) {
            return Err(self.refuse("commit").await);
        }
        let sent = AtomicBool::new(false);
        let mut guard = Unless(Some(|| {
            let reason = "the commit was dropped before it was done";
            match sent.load(Ordering::Relaxed) {
                true => self.lock().lose(reason),
                false => self.lock().fail(reason),
            }
            self.take_back_later();
        }));
        self.finish_running().await;
        if !self.may_commit() {
            guard.done();
            return Err(self.refuse("commit").await);
        }
        let mut stores = Vec::new();
        for reached in self.stores() {
            if let Ok(Place::Transaction(id)) = reached.opening.await {
                stores.push((reached.dataset, id));
            }
        }
        sent.store(!stores.is_empty(), Ordering::Relaxed);
        for (index, (dataset, id)) in stores.iter().enumerate() {
            let Err(cause) = dataset.commit(id).await else {
                let mut state = self.lock();
                let committed = state.stores.iter_mut().find(|reached| same(&reached.dataset, dataset));
                committed.into_iter().for_each(|reached| reached.committed = true);
                continue;
            };
            let committed: Vec<_> = stores[..index].iter().map(|(dataset, _)| dataset.name()).collect();
            let unknown = dataset.may_have_happened(&cause);
            {
                let mut state = self.lock();
                state.fail(cause.to_string());
                match (index, unknown) {
                    (_, true) => state.lose(cause.to_string()),
                    (0, false) => state.set_taken_back(),
                    _ => state.phase = TransactionState::Failed,
                }
            }
            // The store that refused is rolled back too, in case it did not do so itself.
            roll_back(self.stores()).await;
            guard.done();
            return Err(match (index, unknown) {
                (0, false) => ExecError::Dataset(cause),
                (0, true) => ExecError::Transaction(TransactionError::Unknown {
                    message: format!(
                        "{} may have committed the transaction or not: {cause}. Read what is there before you \
                         write it again.",
                        dataset.name()
                    ),
                    cause,
                }),
                _ => {
                    let how = if unknown { "may have committed or not in" } else { "failed in" };
                    let message = format!(
                        "The transaction committed in {} and {how} {}: {cause}. The stores together were not \
                         atomic.",
                        committed.join(", "),
                        dataset.name()
                    );
                    ExecError::Transaction(TransactionError::Partial { message, unknown, cause })
                }
            });
        }
        guard.done();
        self.lock().phase = TransactionState::Committed;
        Ok(())
    }

    /// Takes everything back in every store it reached, once the queries under way are done. It
    /// does nothing when that has happened already or the outcome is
    /// [unknown](TransactionState::Unknown), and is an error after a commit. When this future
    /// is dropped, call it again.
    pub async fn rollback(&self) -> Result<(), ExecError> {
        {
            let mut state = self.lock();
            if state.taken_back || state.phase == TransactionState::Unknown {
                return Ok(());
            }
            let commits = state.ending && !state.owes_rollback();
            if state.phase != TransactionState::Open || commits {
                return Err(state.ended("roll back"));
            }
            state.ending = true;
            state.rolling_back = true;
        }
        let mut guard = Unless(Some(|| self.take_back_later()));
        self.take_back().await;
        guard.done();
        Ok(())
    }

    /// Whether it was open; then it takes no more queries.
    fn start_ending(&self, change: impl FnOnce(&mut State)) -> bool {
        let mut state = self.lock();
        let open = state.is_open();
        if open {
            change(&mut state);
        }
        open
    }

    /// Whether nothing went wrong while the last queries ran.
    fn may_commit(&self) -> bool {
        let state = self.lock();
        state.phase == TransactionState::Open && !state.owes_rollback()
    }

    fn stores(&self) -> Vec<Reached> {
        self.lock().stores.clone()
    }

    /// Why it does nothing more, after the rollback it still owes.
    async fn refuse(&self, action: &str) -> ExecError {
        let owes = self.lock().owes_rollback();
        if owes {
            self.take_back().await;
        }
        self.lock().ended(action)
    }

    /// Goes on with the queries under way until they are done, also with one that its owner started
    /// and does not wait for now.
    async fn finish_running(&self) {
        loop {
            let Some((number, work)) = self.lock().running.last().cloned() else { return };
            work.await;
            self.lock().running.retain(|(other, _)| *other != number);
        }
    }

    /// Rolls back every store while queries can be under way. One that such a query is just opening
    /// comes here with that query.
    async fn take_back_opened(&self) {
        let stores = self.stores();
        roll_back(stores.into_iter().filter(|reached| reached.opening.peek().is_some()).collect()).await;
        self.set_taken_back();
    }

    /// Rolls back every store once no query is under way.
    async fn take_back(&self) {
        self.finish_running().await;
        roll_back(self.stores()).await;
        self.set_taken_back();
    }

    fn set_taken_back(&self) {
        self.lock().set_taken_back();
    }

    fn take_back_later(&self) {
        let tx = self.clone();
        spawn(async move { tx.take_back().await });
    }

    /// The function that used it did not come to its end.
    pub(crate) fn abandon(&self) {
        {
            let mut state = self.lock();
            if state.phase != TransactionState::Open || state.rolling_back {
                return;
            }
            state.fail("its function was dropped or panicked before its end");
            if state.stores.is_empty() {
                state.set_taken_back();
                return;
            }
        }
        self.take_back_later();
    }

    /// Ends it as the result of the function that used it says.
    pub(crate) async fn finish<T, E>(&self, result: Result<T, E>) -> Result<T, E>
    where
        E: From<ExecError> + fmt::Display + 'static,
    {
        let value = match result {
            Ok(value) => value,
            Err(error) => {
                // It fails when the function committed before, and then the error of the function
                // is the one to see.
                let _ = self.rollback().await;
                let says_so =
                    (&error as &dyn Any).downcast_ref::<ExecError>().is_some_and(ExecError::outcome_unknown);
                return Err(match self.lock().unclear && !says_so {
                    true => self.unclear(error.to_string()).into(),
                    false => error,
                });
            }
        };
        if self.lock().is_open() {
            // What fails while the last queries end is told below.
            if let Err(error) = self.commit().await {
                if !matches!(error, ExecError::Transaction(TransactionError::Ended(_))) {
                    return Err(error.into());
                }
            }
        }
        if self.state() == TransactionState::Ending {
            let _ = self.rollback().await;
        }
        let state = self.lock();
        if state.unclear {
            let failure = state.failure.clone().unwrap_or_default();
            drop(state);
            return Err(self.unclear(failure).into());
        } else if state.phase == TransactionState::Open {
            return Err(state.ended("commit").into());
        } else if let Some(failure) = &state.failure {
            let left = match state.kept {
                true => format!("what it wrote to {} before stays", state.direct().join(", ")),
                false => "nothing it wrote is there".to_owned(),
            };
            let message = format!(
                "The transaction was rolled back after a failed query ({failure}), and the function gave Ok all \
                 the same: {left}."
            );
            return Err(ExecError::Transaction(TransactionError::Ended(message)).into());
        }
        Ok(value)
    }

    /// The error of a function whose transaction may have left something, whatever the function said.
    fn unclear(&self, cause: String) -> ExecError {
        let stores = self.lock().direct();
        let place = if stores.is_empty() { "a store".to_owned() } else { stores.join(", ") };
        ExecError::Transaction(TransactionError::Unknown {
            message: format!(
                "{cause}. The transaction did not come to a clear end: {place} gave no clear answer and may have \
                 kept what it was sent. Read what is there before you write it again."
            ),
            cause: cause.into(),
        })
    }

    /// Sends a query. `direct` becomes true when a store without transactions gets a write.
    async fn send(&self, dataset: Shared, request: Request, direct: &AtomicBool) -> Result<Value, ExecError> {
        let opened = self.enter(&dataset).await;
        let place = opened.map_err(|error| ExecError::Dataset(error.into()))?;
        // Another query may have failed while the store was opening the transaction.
        if self.lock().failure.is_some() {
            return Err(self.lock().ended("run a query in"));
        }
        match place {
            Place::Transaction(id) => match resolve(&*dataset, &request.inside(&id)).await {
                // Whatever became of it, it is rolled back with the rest.
                Err(ExecError::Unknown(error)) => Err(ExecError::Dataset(error)),
                result => result,
            },
            Place::Direct => {
                direct.store(request.kind().is_write(), Ordering::Relaxed);
                let result = resolve(&*dataset, &request).await;
                match &result {
                    // An answer that cannot be read is one: the store carried it out.
                    Ok(_) | Err(ExecError::Answer(_)) if request.kind().is_write() => self.lock().keep(),
                    Err(ExecError::Unknown(error)) => self.lock().lose(error.to_string()),
                    _ => {}
                }
                result
            }
        }
    }

    /// Where queries run in this store. Its transaction is opened the first time it is reached.
    async fn enter(&self, dataset: &Shared) -> Result<Place, Unopened> {
        let opening = {
            let mut state = self.lock();
            match state.stores.iter().find(|reached| same(&reached.dataset, dataset)) {
                Some(reached) => reached.opening.clone(),
                None => {
                    let others = state.stores.iter().map(|reached| reached.dataset.name()).collect();
                    let opening = open(dataset.clone(), others);
                    let opening = match Desk::current() {
                        Some(desk) => desk.ask_from(opening).boxed(),
                        None => opening.boxed(),
                    };
                    let opening = opening.shared();
                    state.stores.push(Reached {
                        dataset: dataset.clone(),
                        opening: opening.clone(),
                        rollback: Arc::default(),
                        committed: false,
                    });
                    opening
                }
            }
        };
        opening.await
    }

    /// Runs a query as work that also a commit can go on with.
    async fn work(&self, dataset: Shared, request: Request) -> Result<Value, ExecError> {
        let result: Arc<Mutex<Option<Result<Value, ExecError>>>> = Arc::default();
        let direct = Arc::new(AtomicBool::new(false));
        let work = {
            let (tx, result, direct) = (self.clone(), result.clone(), direct.clone());
            async move {
                let answer = tx.send(dataset, request, &direct).await;
                match &answer {
                    // The query was not run, and can be sent again with a value.
                    Err(error) if error.dataset_error::<UnresolvedContextError>().is_some() => {}
                    Err(error) => {
                        tx.lock().fail(error.to_string());
                        tx.take_back_opened().await;
                    }
                    Ok(_) => {}
                }
                *lock(&result) = Some(answer);
            }
        };
        let (desk, caller) = Desk::new();
        let work = desk.ask_from(work).boxed().shared();
        let number = {
            let mut state = self.lock();
            if !state.is_open() {
                return Err(state.ended("run a query in"));
            }
            state.started += 1;
            let number = state.started;
            state.running.push((number, work.clone()));
            number
        };
        let mut guard = Unless(Some(|| {
            self.lock().running.retain(|(other, _)| *other != number);
            if lock(&result).is_none() {
                let reason = "a query was dropped before its answer";
                if direct.load(Ordering::Relaxed) {
                    self.lock().lose(reason);
                }
                self.lock().fail(reason);
                self.take_back_later();
            }
        }));
        caller.wait_for(work).await;
        guard.done();
        self.lock().running.retain(|(other, _)| *other != number);
        let answer = lock(&result).take();
        answer.expect("the work is done")
    }
}

/// Opens a transaction in a store that has them.
async fn open(dataset: Shared, others: Vec<String>) -> Result<Place, Unopened> {
    dataset.init().await?;
    let supported = dataset.supports().contains(&QueryFeature::Transactions);
    if !supported {
        warn_once(&dataset);
    }
    if !others.is_empty() {
        warn_loudly(format_args!(
            "This transaction now reaches {} as well as {}: each store has a transaction of its own, and the \
             stores together are not atomic.",
            dataset.name(),
            others.join(", ")
        ));
    }
    if !supported {
        return Ok(Place::Direct);
    }
    let id = dataset.begin_transaction().await?;
    if id.is_empty() {
        let refused: DatasetError =
            format!("{}: begin_transaction() gave an empty id.", dataset.name()).into();
        return Err(refused.into());
    }
    Ok(Place::Transaction(id))
}

impl Target for Transaction {
    fn run(&self, request: Request) -> BoxFuture<'_, Result<Value, ExecError>> {
        Box::pin(async move {
            if let Some(answer) = request.answered() {
                return Ok(answer.clone());
            }
            if let QueryKind::Triples | QueryKind::TriplesTerms | QueryKind::Graph = request.kind() {
                return Err(ExecError::Unsupported(
                    "A read of triples and a graph query do not run in a transaction: send them with exec() or \
                     to a dataset."
                        .to_owned(),
                ));
            }
            if let Some(id) = request.transaction() {
                return Err(ExecError::Unsupported(format!(
                    "This query runs in transaction \"{id}\" already, so it cannot be sent in another one."
                )));
            }
            let dataset = match self.0.storage.dataset_in_transaction(&request) {
                Ok(dataset) => dataset,
                Err(error) => {
                    self.failed(&error).await;
                    return Err(error);
                }
            };
            match dataset.prepare(&request).map_err(ExecError::Dataset)? {
                Filled::Same => self.work(dataset, request).await,
                Filled::With(filled) => self.work(dataset, *filled).await,
                Filled::Answer(answer) => Ok(answer),
            }
        })
    }

    fn failed(&self, error: &ExecError) -> BoxFuture<'_, ()> {
        let open = {
            let mut state = self.lock();
            let open = state.is_open();
            if open {
                state.fail(error.to_string());
            }
            open
        };
        Box::pin(async move {
            if open {
                let mut guard = Unless(Some(|| self.take_back_later()));
                self.take_back_opened().await;
                guard.done();
            }
        })
    }
}

impl fmt::Debug for Transaction {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let stores: Vec<_> = self.stores().iter().map(|reached| reached.dataset.name()).collect();
        f.debug_struct("Transaction").field("state", &self.state()).field("stores", &stores).finish()
    }
}

/// Warns of a store without transactions, one time for each store.
fn warn_once(dataset: &Shared) {
    static WARNED: Mutex<Vec<Weak<dyn Dataset>>> = Mutex::new(Vec::new());
    let mut warned = WARNED.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    warned.retain(|known| known.strong_count() > 0);
    if warned.iter().any(|known| known.upgrade().is_some_and(|known| same(&known, dataset))) {
        return;
    }
    warned.push(Arc::downgrade(dataset));
    warn_loudly(format_args!(
        "The store {} does not support transactions; these writes are not atomic. The queries of a transaction \
         run directly on it, one by one.",
        dataset.name()
    ));
}
