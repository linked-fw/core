//! What several tests need: a dataset of one function, and waiting for a future.
#![allow(dead_code)]

use std::future::Future;
use std::pin::pin;
use std::task::{Context, Poll, Waker};

use linked_core::{Answer, BoxFuture, Dataset, DatasetError, GraphQueryError, QueryFeature, Request, Value};

/// The error of a store that did not answer, and may have done what it was asked.
#[derive(Debug)]
pub struct Unanswered(pub String);

impl std::fmt::Display for Unanswered {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for Unanswered {}

/// A dataset whose answers come from a function, which gets the name of the method and the JSON or
/// the transaction.
pub struct Fake<F> {
    pub name: String,
    pub supports: Vec<QueryFeature>,
    pub graphs: bool,
    pub answer: F,
}

impl<F: Fn(&str, &str) -> Result<Value, DatasetError> + Send + Sync> Fake<F> {
    /// It supports everything.
    pub fn new(answer: F) -> Self {
        Fake { name: "Fake".to_owned(), supports: QueryFeature::ALL.to_vec(), graphs: true, answer }
    }

    fn call<'a>(&'a self, method: &'static str, query: &'a Request) -> Answer<'a> {
        Box::pin(async move { (self.answer)(method, query.json()) })
    }
}

impl<F: Fn(&str, &str) -> Result<Value, DatasetError> + Send + Sync> Dataset for Fake<F> {
    fn name(&self) -> String {
        self.name.clone()
    }
    fn supports(&self) -> &[QueryFeature] {
        &self.supports
    }
    fn may_have_happened(&self, error: &DatasetError) -> bool {
        error.is::<Unanswered>()
    }
    fn read_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.call("readQuery", query)
    }
    fn create_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.call("createQuery", query)
    }
    fn update_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.call("updateQuery", query)
    }
    fn delete_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.call("deleteQuery", query)
    }
    fn graph_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        if !self.graphs {
            let refused = GraphQueryError::unsupported(query, "it has no graphQuery method");
            return Box::pin(async { Err(refused.into()) });
        }
        self.call("graphQuery", query)
    }
    fn begin_transaction(&self) -> BoxFuture<'_, Result<String, DatasetError>> {
        Box::pin(async {
            let id = (self.answer)("beginTransaction", "")?;
            Ok(id.as_str().unwrap_or_default().to_owned())
        })
    }
    fn commit<'a>(&'a self, transaction: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async move { (self.answer)("commit", transaction).map(drop) })
    }
    fn rollback<'a>(&'a self, transaction: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async move { (self.answer)("rollback", transaction).map(drop) })
    }
}

/// Runs a future that never has to wait.
pub fn block_on<F: Future>(future: F) -> F::Output {
    match pin!(future).poll(&mut Context::from_waker(Waker::noop())) {
        Poll::Ready(output) => output,
        Poll::Pending => panic!("the datasets of these tests answer at once"),
    }
}
