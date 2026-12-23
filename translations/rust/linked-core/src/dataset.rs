use std::future::Future;

use crate::error::Result;
use crate::query::Query;

/// Where queries are sent to. The library builds queries and brings no way to send them, so an
/// application implements this once, over HTTP or whatever its store speaks.
///
/// ```
/// use linked_core::{prelude::*, Dataset, Request};
///
/// struct Endpoint;
///
/// impl Dataset for Endpoint {
///     type Error = std::io::Error;
///
///     async fn send(&self, request: Request) -> Result<String, std::io::Error> {
///         // Post `request.json` and return the body of the answer.
///         # let _ = request;
///         Ok("[]".to_owned())
///     }
/// }
/// ```
pub trait Dataset: Sync {
    /// What can go wrong on the way.
    type Error;

    /// Sends one query and gives the answer, as JSON text.
    fn send(&self, request: Request) -> impl Future<Output = Result<String, Self::Error>> + Send;
}

/// A query as it is sent.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct Request {
    /// What kind of query it is, for a dataset that sends reads and writes to different places.
    pub kind: QueryKind,
    /// The query as DSL-JSON.
    pub json: String,
}

impl Request {
    pub(crate) fn of(query: &impl Query) -> Result<Self> {
        Ok(Request { kind: query.kind(), json: query.to_json()? })
    }
}

/// The kinds of queries.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
#[non_exhaustive]
pub enum QueryKind {
    /// Reads nodes.
    Select,
    /// Counts nodes.
    Count,
    /// Asks whether there is a node.
    Ask,
    /// Creates a node.
    Create,
    /// Changes nodes.
    Update,
    /// Creates a node or changes it.
    Upsert,
    /// Deletes nodes.
    Delete,
    /// Reads triples.
    Triples,
    /// Asks which terms occur.
    TriplesTerms,
    /// Changes a named graph and its record.
    Graph,
}

impl QueryKind {
    /// Whether the query changes what is stored.
    pub fn is_write(self) -> bool {
        matches!(
            self,
            QueryKind::Create | QueryKind::Update | QueryKind::Upsert | QueryKind::Delete | QueryKind::Graph
        )
    }
}
