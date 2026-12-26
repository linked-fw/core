use std::sync::Arc;

use crate::answer::{AnswerReader, Misfit};
use crate::dataset::{BoxFuture, DatasetError, QueryKind, Request, Target, UnresolvedContextError};
use crate::error::{Error, Result};
use crate::seal::Seal;
use crate::storage::LinkedStorage;
use crate::transaction::TransactionError;
use crate::Value;

/// What every query can do, whatever it asks.
///
/// A query is sent with `.await`, to the dataset that [`LinkedStorage`] has for its shape:
///
/// ```no_run
/// # use linked_core::prelude::*;
/// # #[derive(Shape)]
/// # struct Person { #[property(path = "https://example.org/name")] name: String }
/// # async fn show(archive: linked_core::RemoteDataset) -> Result<(), linked_core::ExecError> {
/// let people = Person::select(|p| p.name()).await?;
/// let old = Person::select(|p| p.name()).exec_on(&archive).await?;
/// # Ok(()) }
/// ```
pub trait Query: Sized {
    /// What the query answers.
    type Answer: Send + 'static;

    /// The query as DSL-JSON, or everything that is wrong with it.
    fn to_json(&self) -> Result<String, Error> {
        self.request().map(|request| request.json().to_owned())
    }

    /// What kind of query it is.
    fn kind(&self) -> QueryKind;

    /// The query as it is sent, for code that passes queries on.
    fn request(&self) -> Result<Request, Error>;

    /// Checks the JSON of an answer against the query and brings it into one form: a value that is
    /// missing is `null` or an empty list, a date is text, and what nobody asked for is left out.
    ///
    /// [`exec`](Self::exec) does this and then makes Rust values of it. This is for code that passes
    /// answers on.
    fn check_answer(&self, answer: Value) -> Result<Value, Misfit>;

    #[doc(hidden)]
    fn reader(&self, _: Seal) -> Arc<dyn Fn(Value) -> Result<Self::Answer, Misfit> + Send + Sync>;

    /// Sends the query to the dataset that [`LinkedStorage`] has for its shape, as `.await` does.
    /// Nothing is sent when the query is not valid.
    fn exec(&self) -> BoxFuture<'static, Result<Self::Answer, ExecError>> {
        execute(self.kind(), self.request(), self.reader(Seal), LinkedStorage::global())
    }

    /// Sends the query to this dataset, storage or transaction.
    fn exec_on<'t, T: Target + ?Sized>(
        &self,
        target: &'t T,
    ) -> BoxFuture<'t, Result<Self::Answer, ExecError>> {
        execute(self.kind(), self.request(), self.reader(Seal), target)
    }
}

fn execute<'t, A: Send + 'static, T: Target + ?Sized>(
    kind: QueryKind,
    request: Result<Request>,
    read: AnswerReader<A>,
    target: &'t T,
) -> BoxFuture<'t, Result<A, ExecError>> {
    Box::pin(async move {
        let request = match request {
            Ok(request) => request,
            // It is about nodes that are not known yet, so it finds none: as a list, or as one node.
            Err(refused) if kind == QueryKind::Select && refused.waits_for_context().is_some() => {
                let nothing = read(Value::Array(Vec::new())).or_else(|_| read(Value::Null));
                return nothing.map_err(ExecError::Answer);
            }
            Err(refused) => return Err(refuse(refused, target).await),
        };
        if let Some(problem) = request.why_unreadable() {
            return Err(refuse(Error::query(problem), target).await);
        }
        let answer = target.run(request.clone()).await?;
        let read = request.check_node(&answer).and_then(|()| read(answer)).map_err(ExecError::Answer);
        if let Err(error) = &read {
            target.failed(error).await;
        }
        read
    })
}

/// A query that is not valid is not sent, and ends the transaction it was meant for: what belongs
/// together would be stored without it. One that waits for the value of a context does not.
pub(crate) async fn refuse<T: Target + ?Sized>(refused: Error, target: &T) -> ExecError {
    if let Some(name) = refused.waits_for_context() {
        return ExecError::Dataset(UnresolvedContextError::new(name).into());
    }
    let error = ExecError::Query(refused);
    target.failed(&error).await;
    error
}

/// A query on a shape, which can run inside a transaction of its store.
pub trait ShapeQuery: Query {
    /// Runs the query in the transaction with this id, which some other program opened. For
    /// transactions of your own see [`LinkedStorage::begin`].
    ///
    /// A query belongs to one transaction: another id is refused. What is made of it afterwards, with
    /// `limit` or `count` for example, is in the same transaction.
    fn in_transaction(self, id: impl Into<String>) -> Self {
        self.enter(id.into())
    }

    #[doc(hidden)]
    fn enter(self, id: String) -> Self;
}

/// Why a query gave no answer. A failure is never an empty answer.
#[derive(Debug)]
#[non_exhaustive]
pub enum ExecError {
    /// The query is not valid and was not sent, or the [sync](crate::sync) it belongs to cannot go
    /// on.
    Query(Error),
    /// No dataset is there for it: [`LinkedStorage`] has none, or several where one is needed.
    Routing(String),
    /// The dataset does not support what the query needs. It was not sent.
    Unsupported(String),
    /// The dataset refused it or could not be reached. A write of these was not carried out, or was
    /// rolled back with the transaction it was sent in.
    Dataset(DatasetError),
    /// The dataset gave no clear answer to a write, and may have carried it out.
    Unknown(DatasetError),
    /// The answer is not what the query asked for.
    Answer(Misfit),
    /// The transaction it was sent in is over, or failed.
    Transaction(TransactionError),
}

impl ExecError {
    /// A write or a commit was sent, and nothing tells whether it was carried out: read what is there
    /// before you send it again. It holds of [`ExecError::Unknown`], [`TransactionError::Unknown`] and a
    /// [`TransactionError::Partial`] that says so.
    ///
    /// A query that gets lost inside the transaction of a store is not among them, because all of the
    /// transaction is rolled back.
    ///
    /// An answer that cannot be read as the query asked, [`ExecError::Answer`], is not among them: the store
    /// did carry out that write.
    pub fn outcome_unknown(&self) -> bool {
        matches!(
            self,
            ExecError::Unknown(_)
                | ExecError::Transaction(
                    TransactionError::Unknown { .. } | TransactionError::Partial { unknown: true, .. }
                )
        )
    }

    /// The error of the dataset, when it is of this type:
    /// `error.dataset_error::<RemoteDatasetError>()`.
    pub fn dataset_error<E: std::error::Error + 'static>(&self) -> Option<&E> {
        match self {
            ExecError::Dataset(error) | ExecError::Unknown(error) => error.downcast_ref(),
            _ => None,
        }
    }
}

impl std::fmt::Display for ExecError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ExecError::Query(error) => error.fmt(f),
            ExecError::Routing(message) | ExecError::Unsupported(message) => f.write_str(message),
            ExecError::Dataset(error) | ExecError::Unknown(error) => error.fmt(f),
            ExecError::Answer(misfit) => misfit.fmt(f),
            ExecError::Transaction(error) => error.fmt(f),
        }
    }
}

/// The message is that of the error inside, so the source is what is behind that one.
impl std::error::Error for ExecError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            ExecError::Dataset(error) | ExecError::Unknown(error) => error.source(),
            ExecError::Transaction(error) => error.source(),
            _ => None,
        }
    }
}

impl From<Error> for ExecError {
    fn from(error: Error) -> Self {
        ExecError::Query(error)
    }
}

/// The transaction of a query.
#[derive(Clone, Debug, Default)]
pub(crate) struct TransactionId(pub Option<String>);

impl TransactionId {
    pub fn enter(&mut self, id: String, problems: &mut Vec<String>) {
        if id.is_empty() {
            problems.push("A transaction id cannot be empty.".to_owned());
            return;
        }
        match &self.0 {
            Some(current) if *current != id => problems.push(format!(
                "This query already runs in transaction \"{current}\"; it cannot be sent in \"{id}\" as well."
            )),
            _ => self.0 = Some(id),
        }
    }
}

/// For a type with `to_request()` and `answer_reader()`. With `in transactions` it needs `data` that
/// holds a `transaction` and `problems` too.
macro_rules! impl_query {
    ([$($generics:tt)*] $type:ty, $kind:expr, $answer:ty, in transactions) => {
        $crate::query::impl_query!([$($generics)*] $type, $kind, $answer);
        impl<$($generics)*> $crate::query::ShapeQuery for $type {
            fn enter(mut self, id: String) -> Self {
                self.data.transaction.enter(id, &mut self.data.problems);
                self
            }
        }
    };
    ([$($generics:tt)*] $type:ty, $kind:expr, $answer:ty) => {
        impl<$($generics)*> $crate::query::Query for $type {
            type Answer = $answer;
            fn kind(&self) -> $crate::dataset::QueryKind {
                $kind
            }
            fn request(&self) -> $crate::error::Result<$crate::dataset::Request, $crate::error::Error> {
                self.to_request()
            }
            fn reader(&self, _: $crate::seal::Seal) -> $crate::answer::AnswerReader<$answer> {
                self.answer_reader()
            }
            fn check_answer(&self, answer: $crate::Value) -> $crate::error::Result<$crate::Value, $crate::Misfit> {
                // A query that is not valid was not sent, and has no answer to check.
                self.to_request().map_or(Ok(()), |request| request.check_node(&answer))?;
                self.checked(answer)
            }
        }
        impl<$($generics)*> ::std::future::IntoFuture for $type {
            type Output = $crate::error::Result<$answer, $crate::query::ExecError>;
            type IntoFuture = $crate::dataset::BoxFuture<'static, Self::Output>;
            /// Sends the query, as [`exec`](crate::Query::exec) does.
            fn into_future(self) -> Self::IntoFuture {
                $crate::query::Query::exec(&self)
            }
        }
    };
}
pub(crate) use impl_query;
