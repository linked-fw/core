use std::sync::Arc;

use crate::answer::{checked_by, list_of, AnswerReader};
use crate::ast::Ast;
use crate::dataset::{QueryKind, Request};
use crate::encode;
use crate::error::{Error, ErrorKind, Result};
use crate::iri::{is_absolute, read_graphs, GraphNames, Iri};
use crate::json::{Json, Object};
use crate::query::impl_query;
use crate::{Misfit, Value};

/// A read below shapes: the triples that have a given subject, predicate or object.
///
/// ```
/// use linked_core::{prelude::*, Triples};
///
/// let about = Triples::for_node("https://example.org/moa").limit(100);
/// let tagged = Triples::of_predicate("https://example.org/tag").from("urn:graph:a");
/// let used = Triples::to_any_of(["https://example.org/a", "https://example.org/b"]).from("urn:graph:a");
/// # about.to_json().unwrap(); tagged.to_json().unwrap(); used.to_json().unwrap();
/// ```
#[derive(Clone)]
#[must_use = "a query does nothing until it is sent"]
pub struct Triples(Pattern);

/// Asks which of several terms occur. Made by [`Triples::to_any_of`],
/// [`Triples::of_any_predicate`] or [`Triples::with_any_predicate`]. The answer is the list of
/// those that do.
#[derive(Clone)]
#[must_use = "a query does nothing until it is sent"]
pub struct TriplesTerms(Pattern);

/// One triple.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Triple {
    /// The node it is about.
    pub subject: Iri,
    /// The predicate.
    pub predicate: Iri,
    /// What it says.
    pub object: Term,
    /// The named graph it was read in; nothing for the default graph.
    pub graph: Option<Iri>,
}

/// The object of a [`Triple`].
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Term {
    /// A node. One without a name has an id that starts with `_:`.
    Node(Iri),
    /// A literal.
    Literal {
        /// Its text, as it is stored.
        value: String,
        /// Its datatype.
        datatype: Iri,
        /// Its language, when it has one.
        language: Option<String>,
    },
}

#[derive(Clone, Default)]
struct Pattern {
    subject: Option<String>,
    predicate: Option<String>,
    object: Option<String>,
    predicates: Option<Vec<String>>,
    objects: Option<Vec<String>>,
    graphs: Vec<String>,
    limit: Option<u64>,
    record_class: Option<String>,
    problems: Vec<String>,
}

impl Pattern {
    fn term(&mut self, position: &str, iri: impl Into<Iri>) -> Option<String> {
        let iri: String = iri.into().into();
        if !is_absolute(&iri) {
            self.problems
                .push(format!("Invalid triples query: {position} must be an absolute IRI; got \"{iri}\"."));
        }
        Some(iri)
    }

    fn terms<T: Into<Iri>>(
        &mut self,
        position: &str,
        iris: impl IntoIterator<Item = T>,
    ) -> Option<Vec<String>> {
        let mut terms = Vec::new();
        for iri in iris {
            if let Some(term) = self.term(position, iri).filter(|term| !terms.contains(term)) {
                terms.push(term);
            }
        }
        Some(terms)
    }

    fn read_from(&mut self, graphs: impl GraphNames) {
        if self.record_class.is_some() {
            self.problems.push("A graph read names its graph already; from() is for other reads.".to_owned());
            return;
        }
        match read_graphs(graphs) {
            Ok(graphs) => self.graphs = graphs,
            Err(problem) => self.problems.push(problem),
        }
    }

    fn write(&self, kind: &str) -> Result<Json> {
        let mut problems = self.problems.clone();
        let object = self.object.is_some() || self.objects.is_some();
        let predicate = self.predicate.is_some() || self.predicates.is_some();
        if self.subject.is_none() && !object && self.graphs.is_empty() {
            problems.push(
                "Invalid triples query: a read of a predicate needs the graphs it reads: name them with from()."
                    .to_owned(),
            );
        }
        if self.subject.is_some() && object && predicate {
            problems.push("Invalid triples query: subject, predicate and object are all given.".to_owned());
        }
        if self.predicate.is_some() && self.predicates.is_some() {
            problems.push(
                "Invalid triples query: a read fixes one predicate or lists several, not both.".to_owned(),
            );
        }
        Error::many(ErrorKind::Query, problems)?;
        let mut out = Object::new();
        out.put("kind", Json::string(kind));
        out.put_some("subject", self.subject.as_ref().map(Json::string));
        out.put_some("predicate", self.predicate.as_ref().map(Json::string));
        out.put_some("object", self.object.as_ref().map(Json::string));
        out.put_some("predicates", self.predicates.as_ref().map(Json::strings));
        out.put_some("objects", self.objects.as_ref().map(Json::strings));
        if !self.graphs.is_empty() {
            out.put("graphs", Json::strings(&self.graphs));
        }
        out.put_some("limit", self.limit.map(|limit| Json::Number(limit as f64)));
        out.put_some("recordClass", self.record_class.as_ref().map(Json::string));
        Ok(out.into_json())
    }
}

impl Triples {
    /// The triples about a node.
    pub fn for_node(node: impl Into<Iri>) -> Self {
        let mut pattern = Pattern::default();
        pattern.subject = pattern.term("subject", node);
        Triples(pattern)
    }

    /// The triples that point to a node.
    pub fn to_node(node: impl Into<Iri>) -> Self {
        let mut pattern = Pattern::default();
        pattern.object = pattern.term("object", node);
        Triples(pattern)
    }

    /// The triples with a predicate, in the graphs that `from` names.
    pub fn of_predicate(predicate: impl Into<Iri>) -> Self {
        Triples(Pattern::default()).with_predicate(predicate)
    }

    /// Asks which of these nodes are pointed to.
    pub fn to_any_of<T: Into<Iri>>(nodes: impl IntoIterator<Item = T>) -> TriplesTerms {
        let mut pattern = Pattern::default();
        pattern.objects = pattern.terms("object", nodes);
        TriplesTerms(pattern)
    }

    /// Asks which of these predicates occur, in the graphs that `from` names.
    pub fn of_any_predicate<T: Into<Iri>>(predicates: impl IntoIterator<Item = T>) -> TriplesTerms {
        Triples(Pattern::default()).with_any_predicate(predicates)
    }

    pub(crate) fn of_graph(graph: String, record_class: &str) -> Self {
        let mut pattern = Pattern::default();
        pattern.read_from(graph);
        pattern.record_class = Some(record_class.to_owned());
        Triples(pattern)
    }

    /// Only the triples with this predicate.
    pub fn with_predicate(mut self, predicate: impl Into<Iri>) -> Self {
        self.0.predicate = self.0.term("predicate", predicate);
        self
    }

    /// Asks which of these predicates the triples have.
    pub fn with_any_predicate<T: Into<Iri>>(
        mut self,
        predicates: impl IntoIterator<Item = T>,
    ) -> TriplesTerms {
        self.0.predicate = None;
        self.0.predicates = self.0.terms("predicate", predicates);
        self.0.limit = None;
        TriplesTerms(self.0)
    }

    /// Reads from this graph or from these graphs.
    pub fn from(mut self, graphs: impl GraphNames) -> Self {
        self.0.read_from(graphs);
        self
    }

    /// At most this many triples, 1 or more.
    pub fn limit(mut self, count: u64) -> Self {
        if count == 0 {
            self.0.problems.push("Invalid triples query: limit must be 1 or more.".to_owned());
        }
        if let Ast::Invalid(problem) = Ast::count(count) {
            self.0.problems.push(problem);
        }
        self.0.limit = Some(count);
        self
    }

    /// The smallest read that tells whether there is any such triple: the answer holds one or none.
    pub fn exists(self) -> Self {
        self.limit(1)
    }
}

impl TriplesTerms {
    /// Only the triples with this predicate.
    pub fn with_predicate(mut self, predicate: impl Into<Iri>) -> Self {
        self.0.predicate = self.0.term("predicate", predicate);
        self
    }

    /// Reads from this graph or from these graphs.
    pub fn from(mut self, graphs: impl GraphNames) -> Self {
        self.0.read_from(graphs);
        self
    }
}

macro_rules! queries {
    ($($type:ident $kind:literal, $answer:ty, $read:expr;)*) => {$(
        impl $type {
            fn to_request(&self) -> Result<Request> {
                Ok(Request::new(QueryKind::$type, self.0.write($kind)?))
            }
            fn checked(&self, answer: Value) -> Result<Value, Misfit> {
                checked_by($read, answer)
            }
            fn answer_reader(&self) -> AnswerReader<$answer> {
                Arc::new($read)
            }
        }
        impl_query!([] $type, QueryKind::$type, $answer);
        impl std::fmt::Debug for $type {
            fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                encode::debug(f, stringify!($type), self.0.write($kind))
            }
        }
    )*};
}
queries! {
    Triples "triples", Vec<Triple>, |answer: Value| list_of::<Triple>(&answer);
    TriplesTerms "triples_terms", Vec<Iri>, |answer: Value| {
        list_of::<String>(&answer).map(|terms| terms.into_iter().map(Iri::from).collect::<Vec<_>>())
    };
}
