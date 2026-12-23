use crate::dataset::{Dataset, QueryKind, Request};
use crate::error::{Error, Result};
use crate::seal::Seal;

/// What every query can do, whatever it asks.
pub trait Query: Sized {
    /// The query as DSL-JSON, or everything that is wrong with it.
    fn to_json(&self) -> Result<String, Error>;

    /// What kind of query it is.
    fn kind(&self) -> QueryKind;

    #[doc(hidden)]
    fn sealed(_: Seal);

    /// Sends the query to a dataset and gives its answer, as JSON text.
    ///
    /// The future borrows the dataset only; nothing is sent when the query is not valid.
    fn send<D: Dataset>(
        &self,
        dataset: &D,
    ) -> impl std::future::Future<Output = Result<String, SendError<D::Error>>> + Send {
        let request = Request::of(self);
        async move {
            let request = request.map_err(SendError::Query)?;
            dataset.send(request).await.map_err(SendError::Dataset)
        }
    }
}

/// A query on a shape, which can run inside a transaction of its store.
pub trait ShapeQuery: Query {
    /// Runs the query in the transaction with this id. A query belongs to one transaction, and this
    /// is the last step of it: what is asked cannot change afterwards.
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
    fn to_json(&self) -> Result<String, Error> {
        self.0.to_json()
    }
    fn kind(&self) -> QueryKind {
        self.0.kind()
    }
    fn sealed(_: Seal) {}
}

impl<Q: ShapeQuery> ShapeQuery for InTransaction<Q> {
    fn enter(self, id: String) -> Self {
        InTransaction(self.0.enter(id))
    }
}

/// Why a query gave no answer.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub enum SendError<E> {
    /// The query is not valid and was not sent, or the [sync](crate::sync) it belongs to cannot go
    /// on.
    Query(Error),
    /// The dataset refused it or could not be reached.
    Dataset(E),
}

impl<E: std::fmt::Display> std::fmt::Display for SendError<E> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SendError::Query(error) => error.fmt(f),
            SendError::Dataset(error) => error.fmt(f),
        }
    }
}

impl<E: std::error::Error + 'static> std::error::Error for SendError<E> {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            SendError::Query(error) => Some(error),
            SendError::Dataset(error) => Some(error),
        }
    }
}

/// The transaction of a query.
#[derive(Clone, Debug, Default)]
pub(crate) struct Transaction(pub Option<String>);

impl Transaction {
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

/// For a type with `write()` and `data` that holds a `transaction` and `problems`.
macro_rules! impl_query {
    ([$($generics:tt)*] $type:ty, $kind:expr) => {
        impl<$($generics)*> $crate::query::Query for $type {
            fn to_json(&self) -> $crate::error::Result<String, $crate::error::Error> {
                self.write().map(|json| json.to_text())
            }
            fn kind(&self) -> $crate::dataset::QueryKind {
                $kind
            }
            fn sealed(_: $crate::seal::Seal) {}
        }
        impl<$($generics)*> $crate::query::ShapeQuery for $type {
            fn enter(mut self, id: String) -> Self {
                self.data.transaction.enter(id, &mut self.data.problems);
                self
            }
        }
    };
}
pub(crate) use impl_query;
