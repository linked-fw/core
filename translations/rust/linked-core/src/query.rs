use std::future::IntoFuture;
use std::sync::Arc;

use crate::answer::{AnswerReader, Misfit};
use crate::dataset::{BoxFuture, DatasetError, QueryKind, Request, Target};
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
        execute(self.request(), self.reader(Seal), LinkedStorage::global())
    }

    /// Sends the query to this dataset, storage or transaction.
    fn exec_on<'t, T: Target + ?Sized>(
        &self,
        target: &'t T,
    ) -> BoxFuture<'t, Result<Self::Answer, ExecError>> {
        execute(self.request(), self.reader(Seal), target)
    }
}

fn execute<'t, A: Send + 'static, T: Target + ?Sized>(
    request: Result<Request>,
    read: AnswerReader<A>,
    target: &'t T,
) -> BoxFuture<'t, Result<A, ExecError>> {
    Box::pin(async move {
        let read = match request {
            Ok(request) => {
                let answer = target.run(request.clone()).await?;
                request.check_node(&answer).and_then(|()| read(answer)).map_err(ExecError::Answer)
            }
            Err(error) => Err(ExecError::Query(error)),
        };
        if let Err(error) = &read {
            target.failed(error).await;
        }
        read
    })
}

/// A query on a shape, which can run inside a transaction of its store.
pub trait ShapeQuery: Query {
    /// Runs the query in the transaction with this id, which some other program opened. For
    /// transactions of your own see [`LinkedStorage::begin`].
    ///
    /// A query belongs to one transaction, and this is the last step of it: what is asked cannot
    /// change afterwards.
    fn in_transaction(self, id: impl Into<String>) -> InTransaction<Self> {
        InTransaction(self.enter(id.into()))
    }

    #[doc(hidden)]
    fn enter(self, id: String) -> Self;
}

/// A query in a transaction, ready to be sent. Made by [`ShapeQuery::in_transaction`].
#[derive(Clone, Debug)]
#[must_use = "a query does nothing until it is sent"]
pub struct InTransaction<Q>(Q);

impl<Q: ShapeQuery> InTransaction<Q> {
    /// Changes nothing for the transaction the query is in, and is refused for another one.
    pub fn in_transaction(self, id: impl Into<String>) -> Self {
        self.enter(id.into())
    }
}

impl<Q: Query> Query for InTransaction<Q> {
    type Answer = Q::Answer;
    fn kind(&self) -> QueryKind {
        self.0.kind()
    }
    fn request(&self) -> Result<Request, Error> {
        self.0.request()
    }
    fn check_answer(&self, answer: Value) -> Result<Value, Misfit> {
        self.0.check_answer(answer)
    }
    fn reader(&self, _: Seal) -> AnswerReader<Q::Answer> {
        self.0.reader(Seal)
    }
}

impl<Q: ShapeQuery> ShapeQuery for InTransaction<Q> {
    fn enter(self, id: String) -> Self {
        InTransaction(self.0.enter(id))
    }
}

impl<Q: Query> IntoFuture for InTransaction<Q> {
    type Output = Result<Q::Answer, ExecError>;
    type IntoFuture = BoxFuture<'static, Self::Output>;
    fn into_future(self) -> Self::IntoFuture {
        self.exec()
    }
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
    /// The dataset refused it or could not be reached.
    Dataset(DatasetError),
    /// The answer is not what the query asked for.
    Answer(Misfit),
    /// The transaction it was sent in is over, or failed.
    Transaction(TransactionError),
}

impl ExecError {
    /// The error of the dataset, when it is of this type:
    /// `error.dataset_error::<RemoteDatasetError>()`.
    pub fn dataset_error<E: std::error::Error + 'static>(&self) -> Option<&E> {
        match self {
            ExecError::Dataset(error) => error.downcast_ref(),
            _ => None,
        }
    }
}

impl std::fmt::Display for ExecError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ExecError::Query(error) => error.fmt(f),
            ExecError::Routing(message) | ExecError::Unsupported(message) => f.write_str(message),
            ExecError::Dataset(error) => error.fmt(f),
            ExecError::Answer(misfit) => misfit.fmt(f),
            ExecError::Transaction(error) => error.fmt(f),
        }
    }
}

/// The message is that of the error inside, so the source is what is behind that one.
impl std::error::Error for ExecError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            ExecError::Dataset(error) => error.source(),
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
