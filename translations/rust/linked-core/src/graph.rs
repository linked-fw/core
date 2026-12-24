//! Named graphs as a whole: creating them, replacing or changing what is in them, and the record
//! that the graph registry keeps of each.
//!
//! The kinds of graphs are shapes: [`OntologyGraph`] and its siblings. Their
//! records are read like any shape, and written with [`GraphShape`].
//!
//! ```
//! use linked_core::{prelude::*, graph::Content, OntologyGraph, Package};
//!
//! let name = OntologyGraph::iri_for("@example/people");
//! let create = OntologyGraph::create(&name)
//!     .set(|g| (g.package().set("@example/people"), g.version().set("1.0.0")))
//!     .with_content(Content::turtle("<urn:a> a <urn:B> ."));
//! let records = OntologyGraph::select(|g| (g.name(), g.version(), g.modified()));
//! # create.to_json().unwrap(); records.to_json().unwrap();
//! ```

use std::marker::PhantomData;

use crate::answer::{AnswerReader, Written};
use crate::ast::Ast;
use crate::builtin::{NamedGraph, OntologyGraph, ShapesGraph};
use crate::dataset::{QueryKind, Request};
use crate::date::DateTime;
use crate::encode;
use crate::error::{Error, ErrorKind, Result};
use crate::handle::{Node, One, Trail};
use crate::iri::{is_absolute, Iri};
use crate::json::{Json, Object};
use crate::meta::ShapeMeta;
use crate::mutation::{changed_property, Action, Change, Changes, Data};
use crate::ontologies::graphs;
use crate::package::Package;
use crate::query::impl_query;
use crate::seal::Seal;
use crate::select::read_data_id;
use crate::shape::{Handle, Queries, Shape};
use crate::triples::Triples;
use crate::{Misfit, Value};

/// The triples of a graph as text.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Content {
    media_type: &'static str,
    text: String,
    text_first: bool,
}

impl Content {
    /// Text in Turtle.
    pub fn turtle(text: impl Into<String>) -> Self {
        Content { media_type: "text/turtle", text: text.into(), text_first: false }
    }

    /// Text in N-Triples.
    pub fn n_triples(text: impl Into<String>) -> Self {
        Content { media_type: "application/n-triples", text: text.into(), text_first: false }
    }

    /// Writes the text before its media type, for a query that has to equal one of another library
    /// byte for byte. It means the same.
    pub fn text_first(self) -> Self {
        Content { text_first: true, ..self }
    }

    fn to_json(&self) -> Json {
        let mut parts = [("mediaType", self.media_type), ("text", &self.text)];
        if self.text_first {
            parts.reverse();
        }
        let mut out = Object::new();
        for (key, value) in parts {
            out.put(key, Json::string(value));
        }
        out.into_json()
    }
}

/// Triples to delete from a graph and to insert into it.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Patch {
    /// In the order they were given in, which is that of the wire.
    parts: Vec<(&'static str, Content)>,
}

impl Patch {
    /// Inserts these triples.
    pub fn insert(content: Content) -> Self {
        Patch { parts: vec![("insert", content)] }
    }

    /// Deletes these triples.
    pub fn delete(content: Content) -> Self {
        Patch { parts: vec![("delete", content)] }
    }

    /// A second content of the same kind takes the place of the first.
    fn with(mut self, part: &'static str, content: Content) -> Self {
        match self.parts.iter_mut().find(|(known, _)| *known == part) {
            Some(known) => known.1 = content,
            None => self.parts.push((part, content)),
        }
        self
    }

    /// Inserts these triples too.
    pub fn and_insert(self, content: Content) -> Self {
        self.with("insert", content)
    }

    /// Deletes these triples too.
    pub fn and_delete(self, content: Content) -> Self {
        self.with("delete", content)
    }

    fn to_json(&self) -> Json {
        let mut out = Object::new();
        for (part, content) in &self.parts {
            out.put(part, content.to_json());
        }
        out.into_json()
    }
}

/// What the kinds of named graphs can do besides being read.
pub trait GraphShape: Queries {
    /// Creates a graph, with its record.
    fn create(graph: impl Into<Iri>) -> GraphCreate<Self> {
        GraphCreate::on("graph_create", Self::shape(), graph)
    }

    /// Changes the record of a graph, and its content when that is given.
    fn update(graph: impl Into<Iri>) -> GraphUpdate<Self> {
        GraphUpdate::on("graph_patch", Self::shape(), graph)
    }

    /// Puts other triples in the place of all that a graph holds.
    fn replace_content(graph: impl Into<Iri>, content: Content) -> GraphUpdate<Self> {
        Self::update(graph).replace_content(content)
    }

    /// Inserts and deletes triples of a graph.
    fn patch_content(graph: impl Into<Iri>, patch: Patch) -> GraphUpdate<Self> {
        Self::update(graph).patch_content(patch)
    }

    /// Deletes a graph and its record.
    fn delete(graph: impl Into<Iri>) -> GraphDelete<Self> {
        GraphDelete::on("graph_drop", Self::shape(), graph)
    }

    /// Reads the triples of a graph.
    fn read_content(graph: impl Into<Iri>) -> Triples {
        Triples::of_graph(graph.into().into(), Self::shape().target_class().unwrap_or_default())
    }
}

impl OntologyGraph {
    /// The name of the ontology graph of a package.
    pub fn iri_for<'a>(package: impl Into<Package<'a>>) -> Iri {
        Iri::new(format!("{}/graph/ontology", package.into().iri()))
    }
}

impl ShapesGraph {
    /// The name of the shapes graph of a package.
    pub fn iri_for<'a>(package: impl Into<Package<'a>>) -> Iri {
        Iri::new(format!("{}/graph/shapes", package.into().iri()))
    }
}

/// What a query on a whole graph answers.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GraphResult {
    /// The graph.
    pub graph: Iri,
    /// Whether anything is different now.
    pub changed: bool,
    /// The hash of what the graph holds.
    pub content_hash: Option<String>,
    /// When it was last changed.
    pub modified: Option<DateTime>,
}

#[derive(Clone)]
struct Draft {
    kind: &'static str,
    shape: &'static ShapeMeta,
    graph: String,
    record: Option<Vec<Change>>,
    content: Option<Content>,
    patch: Option<Patch>,
    content_hash: Option<String>,
}

macro_rules! graph_queries {
    ($($(#[$doc:meta])* $name:ident;)*) => {$(
        $(#[$doc])*
        #[must_use = "a query does nothing until it is sent"]
        pub struct $name<S> {
            draft: Draft,
            shape: PhantomData<fn() -> S>,
        }

        impl<S> $name<S> {
            fn on(kind: &'static str, shape: &'static ShapeMeta, graph: impl Into<Iri>) -> Self {
                let draft = Draft {
                    kind,
                    shape,
                    graph: graph.into().into(),
                    record: None,
                    content: None,
                    patch: None,
                    content_hash: None,
                };
                $name { draft, shape: PhantomData }
            }
        }

        impl<S> Clone for $name<S> {
            fn clone(&self) -> Self {
                $name { draft: self.draft.clone(), shape: PhantomData }
            }
        }

        impl<S> std::fmt::Debug for $name<S> {
            fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                encode::debug(f, stringify!($name), self.draft.write())
            }
        }

        impl<S> $name<S> {
            fn to_request(&self) -> Result<Request> {
                Ok(Request::new(QueryKind::Graph, self.draft.write()?))
            }
            fn checked(&self, answer: Value) -> Result<Value, Misfit> {
                GraphResult::check(answer, crate::builtin::root())
            }
            fn answer_reader(&self) -> AnswerReader<GraphResult> {
                GraphResult::reader(crate::builtin::root())
            }
        }
        impl_query!([S] $name<S>, QueryKind::Graph, GraphResult);
    )*};
}
graph_queries! {
    /// Creates a named graph. Made by [`GraphShape::create`].
    GraphCreate;
    /// Changes a named graph. Made by [`GraphShape::update`], [`GraphShape::replace_content`] and
    /// [`GraphShape::patch_content`].
    GraphUpdate;
    /// Deletes a named graph. Made by [`GraphShape::delete`].
    GraphDelete;
}

macro_rules! records {
    ($($name:ident)*) => {$(
        impl<S: Shape> $name<S> {
            /// The fields of the record, but for its name, its content hash and its time, which
            /// the store fills in.
            pub fn set<T: Changes>(mut self, fields: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
                let node = Handle::wrap(Node::new(Trail::subject(self.draft.shape)));
                self.draft.record = Some(fields(node).into_changes(Seal));
                self
            }

            /// The hash of the content, when it is known already; the store computes it otherwise,
            /// and for an empty one.
            pub fn with_content_hash(mut self, hash: impl Into<String>) -> Self {
                self.draft.content_hash = Some(hash.into()).filter(|hash| !hash.is_empty());
                self
            }
        }
    )*};
}
records!(GraphCreate GraphUpdate);

impl<S> GraphCreate<S> {
    /// The triples the new graph holds.
    pub fn with_content(mut self, content: Content) -> Self {
        self.draft.content = Some(content);
        self
    }
}

impl<S> GraphUpdate<S> {
    /// Puts other triples in the place of all that the graph holds.
    pub fn replace_content(mut self, content: Content) -> Self {
        self.draft.kind = "graph_replace";
        self.draft.content = Some(content);
        self.draft.patch = None;
        self
    }

    /// Inserts and deletes triples.
    pub fn patch_content(mut self, patch: Patch) -> Self {
        self.draft.kind = "graph_patch";
        self.draft.patch = Some(patch);
        self.draft.content = None;
        self
    }
}

impl Draft {
    fn write(&self) -> Result<Json> {
        writable(&self.graph)?;
        self.shape.check()?;
        if self.kind == "graph_patch" && self.record.is_none() && self.patch.is_none() {
            return Err(Error::query("The update changes nothing: give it fields with set(), or content."));
        }
        if self.content_hash.is_some() && self.content.is_none() && self.patch.is_none() {
            return Err(Error::query("A content hash belongs to content, and this query has none."));
        }
        let class = self.shape.target_class().unwrap_or_default();
        let mut out = Object::new();
        out.put("kind", Json::string(self.kind));
        out.put("graph", Json::string(&self.graph));
        out.put("recordClass", Json::string(class));
        match &self.record {
            Some(record) => out.put("record", record_json(self.shape, record)?),
            None if self.kind == "graph_create" => out.put("record", Json::Object(Vec::new())),
            None => {}
        }
        out.put_some("content", self.content.as_ref().map(Content::to_json));
        out.put_some("patch", self.patch.as_ref().map(Patch::to_json));
        out.put_some("contentHash", self.content_hash.as_ref().map(Json::string));
        Ok(out.into_json())
    }
}

fn writable(graph: &str) -> Result<()> {
    let problem = if !is_absolute(graph) {
        format!("A graph name must be an absolute IRI; got \"{graph}\".")
    } else if graph == graphs::registry {
        format!("The graph registry <{graph}> is written only as part of a graph query on another graph.")
    } else if [graphs::default, graphs::union, graphs::allOntologies, graphs::allShapes]
        .iter()
        .any(|name| *name == graph)
    {
        format!("<{graph}> is a portable graph name; it can be read, never written.")
    } else {
        return Ok(());
    };
    Err(Error::new(ErrorKind::GraphName, problem))
}

fn record_json(shape: &'static ShapeMeta, record: &[Change]) -> Result<Json> {
    let mut entries: Vec<(String, Json)> = Vec::new();
    let mut problems = Vec::new();
    for change in record {
        match record_field(shape, change) {
            Ok((label, value)) => match entries.iter_mut().find(|(known, _)| *known == label) {
                Some(known) => known.1 = value,
                None => entries.push((label, value)),
            },
            Err(problem) => problems.push(problem),
        }
    }
    Error::many(ErrorKind::Validation, problems)?;
    Ok(Json::Object(entries))
}

fn record_field(shape: &'static ShapeMeta, change: &Change) -> Result<(String, Json), String> {
    let property = changed_property(change, shape)?;
    let label = property.label();
    let owner = property.owner();
    if owner.id() == NamedGraph::shape().id() && ["name", "contentHash", "modified"].contains(&label) {
        return Err(format!("The record field \"{label}\" is filled in by the store; do not set it."));
    }
    if owner.is_root() {
        return Err(format!("The record of a graph has no field \"{label}\"."));
    }
    if label == "feedsHierarchy" && !shape.is_a(OntologyGraph::shape()) {
        return Err("Only an ontology graph says whether it feeds the class hierarchy.".to_owned());
    }
    let value = match &change.action {
        Action::Unset { .. } => Json::Null,
        Action::Set(Data::List(values)) => {
            values.iter().map(|value| record_value(label, value)).collect::<Result<_, _>>()?
        }
        Action::Set(value) => record_value(label, value)?,
        Action::Edit { .. } => {
            return Err(format!("The record field \"{label}\" is written as a whole: set() it."));
        }
    };
    Ok((label.to_owned(), value))
}

fn record_value(label: &str, value: &Data) -> Result<Json, String> {
    let node = |iri: &str| {
        if is_absolute(iri) {
            Ok(Json::single("id", Json::string(iri)))
        } else {
            Err(format!("The record field \"{label}\" takes an absolute IRI; got \"{iri}\"."))
        }
    };
    match value {
        Data::Value(Ast::Text(text)) => Ok(Json::string(text)),
        Data::Value(Ast::Bool(value)) => Ok(Json::Bool(*value)),
        Data::Value(Ast::Node(iri)) => node(iri),
        Data::Node(described) => match described.reference() {
            Some(id) => node(&read_data_id(id.0.clone())?),
            None => Err(format!(
                "The record field \"{label}\" names a node that exists; it cannot describe a new one."
            )),
        },
        _ => {
            Err(format!("The record field \"{label}\" takes a plain value, not an expression or a context."))
        }
    }
}
