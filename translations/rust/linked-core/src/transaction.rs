//! Queries that count together or not at all.

use std::fmt;
use std::sync::{Arc, Mutex, MutexGuard, Weak};

use serde_json::Value;
use tokio::sync::{OnceCell, RwLock};

use crate::dataset::{resolve, BoxFuture, Dataset, DatasetError, QueryFeature, QueryKind, Request, Target};
use crate::query::ExecError;
use crate::storage::{same, Shared, Storage};
use crate::warning::warn_loudly;

/// Queries that count together or not at all: opened by
/// [`LinkedStorage::begin`](crate::LinkedStorage::begin), used with
/// [`exec_on`](crate::Query::exec_on)`(&tx)`, ended by [`commit`](Self::commit) or
/// [`rollback`](Self::rollback).
///
/// A query of it that fails ends it, and everything is taken back. Each store it reaches has a
/// transaction of its own, so several stores together are not atomic; the log warns of that, and of a
/// store that supports no transactions and runs the queries at once. Copies are the same
/// transaction. One that is never ended expires in the store.
#[derive(Clone)]
#[must_use = "nothing is stored until the transaction is committed"]
pub struct Transaction(Arc<Inner>);

struct Inner {
    storage: Storage,
    state: Mutex<State>,
    /// Every query holds it for reading; ending the transaction waits for them all.
    running: RwLock<()>,
    rolled_back: OnceCell<()>,
}

struct State {
    phase: TransactionState,
    /// `commit` or `rollback` was called: no query may start after it.
    ending: bool,
    rolling_back: bool,
    /// A query failed, and its stores were told to roll back.
    taken_back: bool,
    failure: Option<String>,
    stores: Vec<Reached>,
}

/// A store that the transaction reached.
#[derive(Clone)]
struct Reached {
    dataset: Shared,
    /// Its own transaction, or none for a store that runs the queries at once. Empty until the
    /// store answered.
    id: Arc<OnceCell<Option<String>>>,
}

/// How far a [`Transaction`] is.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TransactionState {
    /// It takes queries.
    Open,
    /// It was committed in every store.
    Committed,
    /// Everything was taken back.
    RolledBack,
    /// It was committed in some of its stores and not in others.
    Failed,
    /// A store broke off before it answered a commit, or a write outside a transaction. Whether it
    /// carried that out is not known: read what is there.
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
        /// What the store that refused said.
        cause: DatasetError,
    },
    /// A store broke off before it answered the commit, and may have carried it out.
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
        self.phase == TransactionState::Open && !self.ending
    }

    fn ended(&self, action: &str) -> ExecError {
        let how = match (self.phase, &self.failure) {
            (TransactionState::Open, _) => "is ending: commit() or rollback() was called".to_owned(),
            (TransactionState::Committed, _) => "was committed".to_owned(),
            (TransactionState::Failed, _) => "failed to commit in every store".to_owned(),
            (TransactionState::Unknown, Some(failure)) => {
                format!("ended without an answer ({failure}), so its outcome is not known")
            }
            (TransactionState::Unknown, None) => "ended without an answer".to_owned(),
            (TransactionState::RolledBack, Some(failure)) => {
                format!("was rolled back after a failed query ({failure})")
            }
            (TransactionState::RolledBack, None) => "was rolled back".to_owned(),
        };
        let direct = self.direct();
        let stays = match self.phase {
            TransactionState::RolledBack if !direct.is_empty() => {
                format!(" What it wrote to {} stays, as that has no transactions.", direct.join(", "))
            }
            _ => String::new(),
        };
        ExecError::Transaction(TransactionError::Ended(format!(
            "This transaction {how}; you cannot {action} it.{stays}"
        )))
    }

    /// The names of the stores that have no transactions and ran the queries at once.
    fn direct(&self) -> Vec<String> {
        let direct = self.stores.iter().filter(|reached| matches!(reached.id.get(), Some(None)));
        direct.map(|reached| reached.dataset.name()).collect()
    }
}

impl Transaction {
    pub(crate) fn new(storage: Storage) -> Self {
        let state = State {
            phase: TransactionState::Open,
            ending: false,
            rolling_back: false,
            taken_back: false,
            failure: None,
            stores: Vec::new(),
        };
        Transaction(Arc::new(Inner {
            storage,
            state: Mutex::new(state),
            running: RwLock::new(()),
            rolled_back: OnceCell::new(),
        }))
    }

    fn lock(&self) -> MutexGuard<'_, State> {
        self.0.state.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// How far it is.
    pub fn state(&self) -> TransactionState {
        self.lock().phase
    }

    /// What the query or the commit that ended it said. Nothing while it is open, and after a commit
    /// or a rollback that was asked for.
    pub fn failed_with(&self) -> Option<String> {
        self.lock().failure.clone()
    }

    /// Commits in every store it reached, one after the other, once the queries under way are done.
    ///
    /// When the first store refuses, all is rolled back and its error comes out. When a later one
    /// does, what the earlier ones committed stays, and that is a [`TransactionError::Partial`]. When
    /// a store breaks off before it answers, it may have committed: a
    /// [`TransactionError::Unknown`], after which only a read tells what is there.
    pub async fn commit(&self) -> Result<(), ExecError> {
        {
            let mut state = self.lock();
            if !state.is_open() {
                return Err(state.ended("commit"));
            }
            state.ending = true;
        }
        let _none_running = self.0.running.write().await;
        if self.state() != TransactionState::Open {
            return Err(self.lock().ended("commit"));
        }
        let stores = self.opened().await;
        for (index, (dataset, id)) in stores.iter().enumerate() {
            let Err(cause) = dataset.commit(id).await else { continue };
            // The store that refused is rolled back too, in case it did not do so itself.
            roll_back(&stores[index..]).await;
            let committed: Vec<_> = stores[..index].iter().map(|(dataset, _)| dataset.name()).collect();
            let mut state = self.lock();
            state.failure = Some(cause.to_string());
            if dataset.may_have_happened(&cause) {
                state.phase = TransactionState::Unknown;
                let before = match committed.is_empty() {
                    true => String::new(),
                    false => format!("The transaction committed in {}. ", committed.join(", ")),
                };
                let message = format!(
                    "{before}{} may have committed it or not: {cause}. Read what is there before you write it \
                     again.",
                    dataset.name()
                );
                return Err(ExecError::Transaction(TransactionError::Unknown { message, cause }));
            }
            if index == 0 {
                state.phase = TransactionState::RolledBack;
                return Err(ExecError::Dataset(cause));
            }
            state.phase = TransactionState::Failed;
            let message = format!(
                "The transaction committed in {} and failed in {}: {cause}. The stores together were not atomic.",
                committed.join(", "),
                dataset.name()
            );
            return Err(ExecError::Transaction(TransactionError::Partial { message, cause }));
        }
        self.lock().phase = TransactionState::Committed;
        Ok(())
    }

    /// Takes everything back in every store it reached, once the queries under way are done. It
    /// does nothing when that has happened already, and is an error after a commit.
    pub async fn rollback(&self) -> Result<(), ExecError> {
        {
            let mut state = self.lock();
            if !state.rolling_back {
                if state.phase == TransactionState::RolledBack {
                    return Ok(());
                }
                if !state.is_open() {
                    return Err(state.ended("roll back"));
                }
                state.ending = true;
                state.rolling_back = true;
            }
        }
        let work = async {
            let _none_running = self.0.running.write().await;
            if self.state() == TransactionState::Open {
                roll_back(&self.opened().await).await;
                self.lock().phase = TransactionState::RolledBack;
            }
        };
        self.0.rolled_back.get_or_init(|| work).await;
        Ok(())
    }

    /// Ends it as the result of the function that used it says.
    pub(crate) async fn finish<T, E: From<ExecError>>(&self, result: Result<T, E>) -> Result<T, E> {
        let value = match result {
            Ok(value) => value,
            Err(error) => {
                // It fails when the function committed before, and then the error of the function
                // is the one to see.
                let _ = self.rollback().await;
                return Err(error);
            }
        };
        if self.state() == TransactionState::Open {
            self.commit().await?;
        } else if self.state() == TransactionState::Unknown {
            return Err(self.lock().ended("commit").into());
        } else if let Some(failure) = self.failed_with() {
            let direct = self.lock().direct();
            let left = match direct.is_empty() {
                true => "nothing it wrote is there".to_owned(),
                false => format!("what it wrote to {} before stays", direct.join(", ")),
            };
            let message = format!(
                "The transaction was rolled back after a failed query ({failure}), and the function gave Ok all \
                 the same: {left}."
            );
            return Err(ExecError::Transaction(TransactionError::Ended(message)).into());
        }
        Ok(value)
    }

    async fn send(&self, request: Request) -> Result<Value, ExecError> {
        let dataset = self.0.storage.dataset_in_transaction(&request)?;
        match self.enter(&dataset).await.map_err(ExecError::Dataset)? {
            // Another query may have failed while the store was opening the transaction.
            _ if self.state() != TransactionState::Open => Err(self.lock().ended("run a query in")),
            Some(id) => resolve(&*dataset, &request.inside(&id)).await,
            None => {
                let result = resolve(&*dataset, &request).await;
                if let Err(ExecError::Dataset(error)) = &result {
                    if request.kind().is_write() && dataset.may_have_happened(error) {
                        let mut state = self.lock();
                        state.phase = TransactionState::Unknown;
                        state.failure = Some(error.to_string());
                    }
                }
                result
            }
        }
    }

    /// The transaction of this store, which is opened the first time the store is reached.
    async fn enter(&self, dataset: &Shared) -> Result<Option<String>, DatasetError> {
        let (others, reached) = {
            let mut state = self.lock();
            match state.stores.iter().find(|reached| same(&reached.dataset, dataset)) {
                Some(reached) => (Vec::new(), reached.clone()),
                None => {
                    let others: Vec<_> = state.stores.iter().map(|reached| reached.dataset.name()).collect();
                    let reached = Reached { dataset: dataset.clone(), id: Arc::default() };
                    state.stores.push(reached.clone());
                    (others, reached)
                }
            }
        };
        let open = || async {
            dataset.init().await?;
            let supported = dataset.supports().contains(&QueryFeature::Transactions);
            if !supported {
                warn_once(dataset);
            }
            if !others.is_empty() {
                warn_loudly(format_args!(
                    "This transaction now reaches {} as well as {}: each store has a transaction of its own, and \
                     the stores together are not atomic.",
                    dataset.name(),
                    others.join(", ")
                ));
            }
            if !supported {
                return Ok(None);
            }
            let id = dataset.begin_transaction().await?;
            if id.is_empty() {
                return Err(format!("{}: begin_transaction() gave an empty id.", dataset.name()).into());
            }
            Ok(Some(id))
        };
        reached.id.get_or_try_init(open).await.cloned()
    }

    /// The stores that have an open transaction, with its id.
    async fn opened(&self) -> Vec<(Shared, String)> {
        let stores = self.lock().stores.clone();
        let mut opened = Vec::new();
        for Reached { dataset, id } in stores {
            // One that is just being opened is waited for; one that failed to is out of it.
            if let Some(id) = id.get_or_init(|| async { None }).await {
                opened.push((dataset, id.clone()));
            }
        }
        opened
    }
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
            let _running = {
                let state = self.lock();
                match self.0.running.try_read() {
                    Ok(running) if state.is_open() => running,
                    _ => return Err(state.ended("run a query in")),
                }
            };
            let result = self.send(request).await;
            if let Err(error) = &result {
                let first = {
                    let mut state = self.lock();
                    let first = !state.taken_back;
                    if state.phase == TransactionState::Open {
                        state.phase = TransactionState::RolledBack;
                        state.failure = Some(error.to_string());
                    }
                    state.taken_back = true;
                    first
                };
                if first {
                    roll_back(&self.opened().await).await;
                }
            }
            result
        })
    }
}

impl fmt::Debug for Transaction {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let state = self.lock();
        let stores: Vec<_> = state.stores.iter().map(|reached| reached.dataset.name()).collect();
        f.debug_struct("Transaction").field("state", &state.phase).field("stores", &stores).finish()
    }
}

/// A store that cannot roll back is reported and does not stop the others.
async fn roll_back(stores: &[(Shared, String)]) {
    for (dataset, id) in stores {
        if let Err(error) = dataset.rollback(id).await {
            log::error!(
                "Rolling back a transaction in {} failed; it expires there instead: {error}",
                dataset.name()
            );
        }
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
