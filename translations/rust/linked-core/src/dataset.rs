use std::fmt;
use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

use serde_json::Value;

use crate::answer::Misfit;
use crate::answer::{describe, FromAnswer};
use crate::error::Result;
use crate::json::Json;
#[cfg(feature = "remote")]
use crate::json::Unfilled;
use crate::meta::ShapeMeta;
use crate::query::ExecError;

/// A future that another thread can go on with.
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// What went wrong in a dataset: any error.
pub type DatasetError = Box<dyn std::error::Error + Send + Sync>;

/// What a dataset answers: the JSON of the answer.
pub type Answer<'a> = BoxFuture<'a, Result<Value, DatasetError>>;

/// Where queries go: a server, a store, or something of your own in front of one.
///
/// [`RemoteDataset`](crate::RemoteDataset) is the one the library brings. An implementation gets the
/// query as DSL-JSON and gives back the JSON of the answer; the library checks it and reads it into
/// Rust values.
///
/// ```
/// use linked_core::{Answer, Dataset, QueryFeature, Request, Value};
///
/// /// A store that holds nothing.
/// struct Nothing;
///
/// impl Dataset for Nothing {
///     fn read_query<'a>(&'a self, _query: &'a Request) -> Answer<'a> {
///         Box::pin(async { Ok(Value::Array(vec![])) })
///     }
///     fn create_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
///         Box::pin(async move { Err(format!("nothing is stored here: {}", query.json()).into()) })
///     }
///     fn update_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
///         self.create_query(query)
///     }
///     fn delete_query<'a>(&'a self, _query: &'a Request) -> Answer<'a> {
///         Box::pin(async { Ok(serde_json::json!({"deleted": [], "count": 0})) })
///     }
/// }
/// ```
pub trait Dataset: Send + Sync {
    /// What messages call it. The name of the type, unless you say otherwise.
    fn name(&self) -> String {
        let name = std::any::type_name::<Self>();
        let plain = name.split('<').next().unwrap_or(name);
        plain.rsplit("::").next().unwrap_or(plain).to_owned()
    }

    /// The features it answers beyond the plain queries. A query that needs another one is refused
    /// before it is sent.
    fn supports(&self) -> &[QueryFeature] {
        &[]
    }

    /// Gets ready, and finds out what it supports. A transaction calls it before the first query;
    /// call it yourself to learn at the start of a program whether a server is there.
    fn init(&self) -> BoxFuture<'_, Result<(), DatasetError>> {
        Box::pin(async { Ok(()) })
    }

    /// Answers a select, a count, an ask or a read of triples.
    fn read_query<'a>(&'a self, query: &'a Request) -> Answer<'a>;

    /// Creates a node and answers it.
    fn create_query<'a>(&'a self, query: &'a Request) -> Answer<'a>;

    /// Changes nodes, for an update and an upsert.
    fn update_query<'a>(&'a self, query: &'a Request) -> Answer<'a>;

    /// Deletes nodes.
    fn delete_query<'a>(&'a self, query: &'a Request) -> Answer<'a>;

    /// Changes a named graph and its record.
    fn graph_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        let refused = GraphQueryError::unsupported(query, "it has no graph queries");
        Box::pin(async move { Err(refused.into()) })
    }

    /// Opens a transaction and answers its id. For a dataset that supports
    /// [`Transactions`](QueryFeature::Transactions).
    fn begin_transaction(&self) -> BoxFuture<'_, Result<String, DatasetError>> {
        Box::pin(async { Err("this dataset has no transactions".into()) })
    }

    /// Commits a transaction.
    fn commit<'a>(&'a self, _transaction: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async { Err("this dataset has no transactions".into()) })
    }

    /// Takes back what a transaction did.
    fn rollback<'a>(&'a self, _transaction: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async { Err("this dataset has no transactions".into()) })
    }

    /// Whether a write or a commit that failed with this error may have been carried out all the
    /// same, as when a server broke off before its answer. An [`ExecError`] and a
    /// [`Transaction`](crate::Transaction) then say that the outcome is unknown.
    ///
    /// Unless you write it, it holds of a [`RemoteDatasetError`](crate::RemoteDatasetError) that says so,
    /// also when that is the cause of another error.
    fn may_have_happened(&self, error: &DatasetError) -> bool {
        #[cfg(feature = "remote")]
        {
            let mut causes =
                std::iter::successors(Some(&**error as &(dyn std::error::Error + 'static)), |error| {
                    error.source()
                });
            causes.any(|error| error.downcast_ref().is_some_and(crate::RemoteDatasetError::outcome_unknown))
        }
        #[cfg(not(feature = "remote"))]
        {
            let _ = error;
            false
        }
    }

    /// The query as this dataset is to get it. An error here means that nothing was sent.
    #[doc(hidden)]
    fn prepare(&self, _query: &Request) -> Result<Filled, DatasetError> {
        Ok(Filled::Same)
    }

    /// Where the dataset itself is. An [`Arc`] of it is the same dataset.
    #[doc(hidden)]
    fn place(&self) -> *const () {
        std::ptr::from_ref(self).cast()
    }
}

impl<D: Dataset + ?Sized> Dataset for Arc<D> {
    fn name(&self) -> String {
        (**self).name()
    }
    fn supports(&self) -> &[QueryFeature] {
        (**self).supports()
    }
    fn init(&self) -> BoxFuture<'_, Result<(), DatasetError>> {
        (**self).init()
    }
    fn may_have_happened(&self, error: &DatasetError) -> bool {
        (**self).may_have_happened(error)
    }
    fn read_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        (**self).read_query(query)
    }
    fn create_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        (**self).create_query(query)
    }
    fn update_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        (**self).update_query(query)
    }
    fn delete_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        (**self).delete_query(query)
    }
    fn graph_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        (**self).graph_query(query)
    }
    fn begin_transaction(&self) -> BoxFuture<'_, Result<String, DatasetError>> {
        (**self).begin_transaction()
    }
    fn commit<'a>(&'a self, transaction: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        (**self).commit(transaction)
    }
    fn rollback<'a>(&'a self, transaction: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        (**self).rollback(transaction)
    }
    fn prepare(&self, query: &Request) -> Result<Filled, DatasetError> {
        (**self).prepare(query)
    }
    fn place(&self) -> *const () {
        (**self).place()
    }
}

macro_rules! features {
    ($($(#[$doc:meta])* $name:ident $text:literal;)*) => {
        /// What a query may need of a dataset beyond the plain queries.
        #[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
        #[non_exhaustive]
        pub enum QueryFeature {
            $($(#[$doc])* $name,)*
            /// The [extension](crate::Extension) with this name: its functions and aggregates.
            Extension(&'static str),
        }

        impl QueryFeature {
            /// Every feature of the library itself.
            pub const ALL: &'static [QueryFeature] = &[$(QueryFeature::$name),*];

            /// Its name on the wire and in core.
            pub fn as_str(self) -> &'static str {
                match self {
                    $(QueryFeature::$name => $text,)*
                    QueryFeature::Extension(name) => name,
                }
            }
        }
    };
}
features! {
    /// A grouped select.
    GroupBy "groupBy";
    /// The lowest value.
    Min "min";
    /// The highest value.
    Max "max";
    /// A delete that names no shape.
    ShapelessDelete "shapelessDelete";
    /// A read of triples by predicate or object.
    TriplesPattern "triplesPattern";
    /// An ask. Without it an ask with a shape is sent as a select of one node.
    Ask "ask";
    /// Paths that end at the same node.
    SharedNodes "sharedNodes";
    /// A read of triples.
    Triples "triples";
    /// A question which terms occur in triples.
    TriplesTerms "triplesTerms";
    /// Transactions.
    Transactions "transactions";
}

/// A query as it is sent.
#[derive(Clone, Debug)]
pub struct Request {
    kind: QueryKind,
    json: Json,
    text: String,
    shape: Option<&'static ShapeMeta>,
    /// The same question for a store that knows no ask.
    existence: Option<Box<Request>>,
    /// What the library answers itself: the query is about nobody.
    answered: Option<Value>,
    /// Why its answer could not be read right, when the wire has a form for it all the same.
    unreadable: Option<String>,
}

/// A query was not sent, because a [`Context`](crate::Context) in it has no value: give it one with
/// [`with_value`](crate::Context::with_value). A select is not an error then, and finds nothing.
///
/// A [`Dataset`] that has to run a query with a context it knows no value for gives this error. The
/// library then answers as above, and a transaction goes on.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct UnresolvedContextError {
    name: String,
}

impl UnresolvedContextError {
    /// The error for the context with this name.
    pub fn new(name: impl Into<String>) -> Self {
        UnresolvedContextError { name: name.into() }
    }

    /// The name of the context.
    pub fn context(&self) -> &str {
        &self.name
    }
}

impl fmt::Display for UnresolvedContextError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Query context \"{}\" is not set and could not be resolved at lowering time.", self.name)
    }
}

impl std::error::Error for UnresolvedContextError {}

/// A query whose contexts were looked at.
#[doc(hidden)]
#[derive(Debug)]
pub enum Filled {
    /// It has none that needs a value.
    Same,
    With(Box<Request>),
    /// A context has no value yet, and this is what the library answers.
    Answer(Value),
}

impl Request {
    pub(crate) fn new(kind: QueryKind, json: Json) -> Self {
        let text = json.to_text();
        Request { kind, json, text, shape: None, existence: None, answered: None, unreadable: None }
    }

    pub(crate) fn about(self, shape: &'static ShapeMeta) -> Self {
        Request { shape: Some(shape), ..self }
    }

    pub(crate) fn or_by(self, existence: Request) -> Self {
        Request { existence: Some(Box::new(existence)), ..self }
    }

    pub(crate) fn answered_if(self, answered: bool, answer: impl Into<Value>) -> Self {
        Request { answered: answered.then(|| answer.into()), ..self }
    }

    pub(crate) fn unreadable(self, problem: Option<String>) -> Self {
        Request { unreadable: problem, ..self }
    }

    pub(crate) fn why_unreadable(&self) -> Option<&str> {
        self.unreadable.as_deref()
    }

    pub(crate) fn answered(&self) -> Option<&Value> {
        self.answered.as_ref()
    }

    /// The same query inside a transaction.
    pub(crate) fn inside(mut self, transaction: &str) -> Self {
        if let Json::Object(entries) = &mut self.json {
            entries.push(("txId".to_owned(), Json::string(transaction)));
        }
        self.text = self.json.to_text();
        self.existence = self.existence.map(|request| Box::new(request.inside(transaction)));
        self
    }

    #[cfg(feature = "remote")]
    /// The query with the nodes of its contexts, for a server that has contexts of its own.
    pub(crate) fn fill_contexts(&self) -> Result<Filled, DatasetError> {
        let (true, Json::Object(entries)) = (self.json.has_context(), &self.json) else {
            return Ok(Filled::Same);
        };
        let ids = ["subject", "subjects", "targetId", "ids"];
        let filled = entries.iter().map(|(key, value)| {
            let as_id = ids.contains(&key.as_str());
            Ok((key.clone(), value.fill_contexts(as_id)?))
        });
        match filled.collect::<Result<_, _>>() {
            Ok(entries) => {
                let json = Json::Object(entries);
                let text = json.to_text();
                Ok(Filled::With(Box::new(Request { json, text, existence: None, ..self.clone() })))
            }
            Err(Unfilled::Property(name, property)) => Err(format!(
                "RemoteDataset: this query reads \"{property}\" of the query context \"{name}\", which the data \
                 server cannot do: its contexts are its own. Read the value first and use it in the query."
            )
            .into()),
            Err(Unfilled::NoValue(name)) => match self.answer_without_context() {
                Some(answer) => Ok(Filled::Answer(answer)),
                None => Err(UnresolvedContextError::new(name).into()),
            },
        }
    }

    /// What a query answers while a context in it has no value. For one that has to know it, nothing.
    fn answer_without_context(&self) -> Option<Value> {
        let about_it = matches!(self.entry("subject"), Some(Json::Context { value: None, .. }));
        match self.kind {
            QueryKind::Select if self.entry("one") == Some(&Json::Bool(true)) => Some(Value::Null),
            QueryKind::Select => Some(Value::Array(Vec::new())),
            QueryKind::Count if about_it => Some(0.into()),
            QueryKind::Ask if about_it => Some(false.into()),
            _ => None,
        }
    }

    /// What kind of query it is.
    pub fn kind(&self) -> QueryKind {
        self.kind
    }

    /// The query as DSL-JSON.
    pub fn json(&self) -> &str {
        &self.text
    }

    /// The shape that the query is about; nothing for a read of triples, a graph query and a query
    /// on nodes of any shape.
    pub fn shape(&self) -> Option<&'static ShapeMeta> {
        self.shape
    }

    /// The transaction the query runs in.
    pub fn transaction(&self) -> Option<&str> {
        self.text_of("txId")
    }

    /// The graph that a [graph query](crate::graph) is about.
    pub fn graph(&self) -> Option<&str> {
        self.text_of("graph")
    }

    fn entry(&self, key: &str) -> Option<&Json> {
        let Json::Object(entries) = &self.json else { return None };
        entries.iter().find(|(known, _)| known == key).map(|(_, value)| value)
    }

    fn text_of(&self, key: &str) -> Option<&str> {
        match self.entry(key) {
            Some(Json::String(text)) => Some(text),
            _ => None,
        }
    }

    pub(crate) fn record_class(&self) -> Option<&str> {
        self.text_of("recordClass")
    }

    pub(crate) fn limit(&self) -> Option<usize> {
        match self.entry("limit") {
            Some(Json::Number(limit)) => Some(*limit as usize),
            _ => None,
        }
    }

    /// Refuses an answer about another node than the one node that the query names.
    pub(crate) fn check_node(&self, answer: &Value) -> Result<(), Misfit> {
        if self.kind == QueryKind::Delete {
            return self.check_deleted(answer);
        }
        let asked = match self.kind {
            QueryKind::Select => self.text_of("subject"),
            QueryKind::Update | QueryKind::Upsert => self.text_of("targetId"),
            QueryKind::Create => self.own_id(),
            _ => None,
        };
        match (asked, answer.get("id").and_then(Value::as_str)) {
            (Some(asked), Some(answered)) if asked != answered => {
                Err(Misfit::new(format!("is <{answered}>, and the query is about <{asked}>")).inside("id"))
            }
            _ => Ok(()),
        }
    }

    /// The id that a create gives its node.
    fn own_id(&self) -> Option<&str> {
        let Some(Json::Object(data)) = self.entry("data") else { return None };
        match &data.iter().find(|(key, _)| key == "__id")?.1 {
            Json::String(id) => Some(id),
            _ => None,
        }
    }

    /// What was deleted by id has one of those ids among it, next to the nodes that belonged to them.
    fn check_deleted(&self, answer: &Value) -> Result<(), Misfit> {
        let Some(Json::Array(asked)) = self.entry("ids") else { return Ok(()) };
        let ids = asked.iter().map(|id| match id {
            Json::String(id) | Json::Context { value: Some(id), .. } => Some(id.as_str()),
            _ => None,
        });
        let Some(ids) = ids.collect::<Option<Vec<_>>>() else { return Ok(()) };
        let deleted = answer.get("deleted").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
        let mut deleted = deleted.iter().filter_map(|node| node.get("id")?.as_str()).peekable();
        match deleted.peek().copied() {
            Some(other) if !deleted.any(|id| ids.contains(&id)) => {
                Err(Misfit::new(format!("has <{other}>, and none of the nodes to delete")).inside("deleted"))
            }
            _ => Ok(()),
        }
    }

    /// The terms that a [`TriplesTerms`](crate::TriplesTerms) asks about.
    pub(crate) fn terms(&self) -> Vec<&str> {
        let terms = self.entry("objects").or_else(|| self.entry("predicates"));
        let Some(Json::Array(terms)) = terms else { return Vec::new() };
        fn text(term: &Json) -> Option<&str> {
            match term {
                Json::String(text) => Some(text),
                _ => None,
            }
        }
        terms.iter().filter_map(text).collect()
    }

    /// The features that a dataset must support to answer it.
    pub fn features(&self) -> Vec<QueryFeature> {
        let mut features = Vec::new();
        match self.kind {
            QueryKind::Triples => features.push(QueryFeature::Triples),
            QueryKind::TriplesTerms => features.push(QueryFeature::TriplesTerms),
            QueryKind::Delete if self.shape.is_none() => features.push(QueryFeature::ShapelessDelete),
            _ => {}
        }
        if self.kind.is_triples()
            && ["predicate", "object", "predicates", "objects"].iter().any(|key| self.entry(key).is_some())
        {
            features.push(QueryFeature::TriplesPattern);
        }
        if let Some(Json::Array(required)) = self.entry("requires") {
            let named = |name: &Json| {
                let Json::String(name) = name else { return None };
                let known = QueryFeature::ALL.iter().copied().find(|feature| feature.as_str() == name);
                Some(known.unwrap_or_else(|| QueryFeature::Extension(crate::extension::kept(name))))
            };
            features.extend(required.iter().filter_map(named));
        }
        if self.transaction().is_some() {
            features.push(QueryFeature::Transactions);
        }
        features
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

    fn is_triples(self) -> bool {
        matches!(self, QueryKind::Triples | QueryKind::TriplesTerms)
    }
}

/// Why a dataset refused a [graph query](crate::graph).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
#[non_exhaustive]
pub enum GraphQueryCode {
    /// The dataset has no graph queries, or not this one.
    UnsupportedQueryKind,
    /// The name can be read and never written.
    GraphNameReadOnly,
    /// No record of the graph is in the registry.
    GraphNotRegistered,
    /// There is a graph of this name already.
    GraphExists,
    /// The server has no store for a graph of this name.
    GraphNotRouted,
}

impl GraphQueryCode {
    #[cfg(feature = "remote")]
    pub(crate) const ALL: [GraphQueryCode; 5] = [
        GraphQueryCode::UnsupportedQueryKind,
        GraphQueryCode::GraphNameReadOnly,
        GraphQueryCode::GraphNotRegistered,
        GraphQueryCode::GraphExists,
        GraphQueryCode::GraphNotRouted,
    ];

    /// The code on the wire.
    pub fn as_str(self) -> &'static str {
        match self {
            GraphQueryCode::UnsupportedQueryKind => "unsupported-query-kind",
            GraphQueryCode::GraphNameReadOnly => "graph-name-read-only",
            GraphQueryCode::GraphNotRegistered => "graph-not-registered",
            GraphQueryCode::GraphExists => "graph-exists",
            GraphQueryCode::GraphNotRouted => "graph-not-routed",
        }
    }
}

/// A dataset refused a graph query. Nothing was changed.
#[derive(Debug)]
pub struct GraphQueryError {
    code: GraphQueryCode,
    graph: Option<String>,
    message: String,
    cause: Option<DatasetError>,
}

impl GraphQueryError {
    /// The refusal of `query` for this reason.
    pub fn new(code: GraphQueryCode, query: &Request, message: impl Into<String>) -> Self {
        GraphQueryError {
            code,
            graph: query.graph().map(str::to_owned),
            message: message.into(),
            cause: None,
        }
    }

    /// The refusal of a dataset that does not have graph queries, or not this one.
    pub fn unsupported(query: &Request, reason: &str) -> Self {
        let kind = query.text_of("kind").unwrap_or_default();
        let graph = query.graph().map(|graph| format!(" on <{graph}>")).unwrap_or_default();
        let message = format!("This dataset does not support graph queries ({kind}{graph}): {reason}");
        GraphQueryError::new(GraphQueryCode::UnsupportedQueryKind, query, message)
    }

    /// With the error behind it.
    pub fn caused_by(self, cause: impl Into<DatasetError>) -> Self {
        GraphQueryError { cause: Some(cause.into()), ..self }
    }

    /// Why.
    pub fn code(&self) -> GraphQueryCode {
        self.code
    }

    /// The graph that the query named.
    pub fn graph(&self) -> Option<&str> {
        self.graph.as_deref()
    }
}

impl fmt::Display for GraphQueryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for GraphQueryError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        self.cause.as_deref().map(|cause| cause as _)
    }
}

// ---------------------------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------------------------

/// Where a single query can be sent: a [`Dataset`], a [`Storage`](crate::Storage) or a
/// [`Transaction`](crate::Transaction).
pub trait Target: Send + Sync {
    /// Sends a query and gives the JSON of its answer, checked as far as every store must keep to
    /// it: a count is a whole number, an ask a boolean.
    ///
    /// This is what [`exec_on`](crate::Query::exec_on) does before it reads the answer into Rust
    /// values. Use it to pass queries on.
    fn run(&self, request: Request) -> BoxFuture<'_, Result<Value, ExecError>>;

    /// Where the store for this shape is, and its name.
    #[doc(hidden)]
    fn store_of(&self, _shape: &'static ShapeMeta) -> Option<(usize, String)> {
        None
    }

    /// Hears of a query that is not valid, or whose answer did not fit.
    #[doc(hidden)]
    fn failed(&self, _error: &ExecError) -> BoxFuture<'_, ()> {
        Box::pin(async {})
    }
}

impl<D: Dataset + ?Sized> Target for D {
    fn run(&self, request: Request) -> BoxFuture<'_, Result<Value, ExecError>> {
        Box::pin(async move { resolve(self, &request).await })
    }
    fn store_of(&self, _shape: &'static ShapeMeta) -> Option<(usize, String)> {
        Some((self.place() as usize, self.name()))
    }
}

/// Refuses a query that needs more than the dataset supports.
pub(crate) fn check_support(
    name: &str,
    supported: &[QueryFeature],
    request: &Request,
) -> Result<(), ExecError> {
    let missing: Vec<_> =
        request.features().into_iter().filter(|feature| !supported.contains(feature)).collect();
    if let (true, Some(id)) = (missing.contains(&QueryFeature::Transactions), request.transaction()) {
        return Err(ExecError::Unsupported(format!(
            "This query runs in transaction \"{id}\", and the dataset it was sent to ({name}) supports no \
             transactions. It is refused rather than run outside its transaction."
        )));
    }
    if missing.is_empty() {
        return Ok(());
    }
    let names: Vec<_> = missing.iter().map(|feature| format!("'{}'", feature.as_str())).collect();
    Err(ExecError::Unsupported(format!(
        "This query needs {}, which the dataset it was sent to ({name}) does not support. It is refused rather \
         than sent: a store that does not know the feature would answer without it, and the answer would look real.",
        names.join(", ")
    )))
}

/// Sends a query to one dataset and checks the answer. A failure is never an empty answer.
pub(crate) async fn resolve<D: Dataset + ?Sized>(dataset: &D, request: &Request) -> Result<Value, ExecError> {
    if let Some(answer) = request.answered() {
        return Ok(answer.clone());
    }
    check_support(&dataset.name(), dataset.supports(), request)?;
    let answer = match request.kind {
        QueryKind::Ask if !dataset.supports().contains(&QueryFeature::Ask) => {
            return existence(dataset, request).await
        }
        QueryKind::TriplesTerms if request.terms().is_empty() => return Ok(Value::Array(Vec::new())),
        QueryKind::Select
        | QueryKind::Count
        | QueryKind::Ask
        | QueryKind::Triples
        | QueryKind::TriplesTerms => dataset.read_query(request),
        QueryKind::Create => dataset.create_query(request),
        QueryKind::Update | QueryKind::Upsert => dataset.update_query(request),
        QueryKind::Delete => dataset.delete_query(request),
        QueryKind::Graph => dataset.graph_query(request),
    };
    let answer = match answer.await {
        Ok(answer) => answer,
        Err(error) => {
            let nothing = error.is::<UnresolvedContextError>().then(|| request.answer_without_context());
            return nothing.flatten().ok_or_else(|| {
                match request.kind.is_write() && dataset.may_have_happened(&error) {
                    true => ExecError::Unknown(error),
                    false => ExecError::Dataset(error),
                }
            });
        }
    };
    let refused = |what: &str| {
        let got = match &answer {
            Value::Number(number) => number.to_string(),
            answer => describe(answer).to_owned(),
        };
        Err(ExecError::Answer(crate::Misfit::new(format!("{what}; {} gave {got}", dataset.name()))))
    };
    match request.kind {
        QueryKind::Count if u64::from_answer(&answer).is_err() => {
            refused("a count is a whole number from 0, and nothing else is taken for one")
        }
        QueryKind::Ask if !answer.is_boolean() => {
            refused("an ask is a boolean, and nothing else is taken for one")
        }
        QueryKind::Triples if !answer.is_array() => refused("a read of triples is a list"),
        QueryKind::TriplesTerms => match &answer {
            Value::Array(found) => {
                let asked = request.terms().into_iter();
                let known = asked.filter(|term| found.iter().any(|found| found.as_str() == Some(term)));
                Ok(known.collect())
            }
            _ => refused("a question about terms is answered with a list"),
        },
        _ => Ok(answer),
    }
}

/// An ask for a store that has none: a select of one node.
async fn existence<D: Dataset + ?Sized>(dataset: &D, request: &Request) -> Result<Value, ExecError> {
    let Some(select) = &request.existence else {
        return Err(ExecError::Unsupported(format!(
            "The dataset {} supports no 'ask', and an ask about a node of any shape has no shape to select by. Ask \
             through a shape: `Person::exists(id)`.",
            dataset.name()
        )));
    };
    match dataset.read_query(select).await.map_err(ExecError::Dataset)? {
        Value::Null => Ok(false.into()),
        Value::Array(rows) => Ok((!rows.is_empty()).into()),
        Value::Object(_) => Ok(true.into()),
        other => Err(ExecError::Answer(crate::Misfit::new(format!(
            "rows, a row or null belong here, and {} gave {}",
            dataset.name(),
            describe(&other)
        )))),
    }
}
