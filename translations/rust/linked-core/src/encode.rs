//! Queries as DSL-JSON. The order of the keys is part of the wire.

use std::collections::BTreeMap;

use crate::ast::{Ast, Logic, Quantified};
use crate::error::{Error, ErrorKind, Result};
use crate::group::Grouping;
use crate::handle::{context_problem, member_shape, PathFilter, Trail};
use crate::json::{Json, Object};
use crate::meta::{name_problem, PropertyMeta, ShapeMeta};
use crate::registry;
use crate::select::{Minus, Order, SelectData, Subject};
use crate::selection::{Item, RawField, Sub};
use crate::WIRE_VERSION;

/// Writes the parts of a query and keeps what is wrong with them.
#[derive(Default)]
pub(crate) struct Encoder {
    problems: Vec<String>,
    /// The relation whose filter is written, in a sort key.
    sorted_by: Option<&'static PropertyMeta>,
}

/// An object that starts with the version of the wire.
pub(crate) fn envelope() -> Object {
    let mut out = Object::new();
    out.put("v", Json::string(WIRE_VERSION));
    out
}

pub(crate) fn debug(f: &mut std::fmt::Formatter<'_>, name: &str, written: Result<Json>) -> std::fmt::Result {
    match written {
        Ok(json) => write!(f, "{name}({})", json.to_text()),
        Err(error) => write!(f, "{name}(invalid: {error})"),
    }
}

impl Encoder {
    pub fn problem(&mut self, problem: impl Into<String>) {
        let problem = problem.into();
        if !self.problems.contains(&problem) {
            self.problems.push(problem);
        }
    }

    /// The value, or nothing and a problem.
    pub fn take<T>(&mut self, value: Result<T, String>) -> Option<T> {
        value.map_err(|problem| self.problem(problem)).ok()
    }

    pub fn finish(self) -> Result<()> {
        Error::many(ErrorKind::Query, self.problems)
    }

    // Paths -----------------------------------------------------------------------------------

    /// A path that starts at `shape`. Where it takes a property the shape before it does not have,
    /// it says which shape the property is of.
    pub fn path(&mut self, path: &[&'static PropertyMeta], shape: &'static ShapeMeta) -> String {
        let mut current = shape;
        let mut steps = Vec::new();
        for property in path {
            let known = current.query_property(property.label());
            if known.is_none_or(|known| known.id() != property.id()) {
                current = property.owner();
                if let Some(problem) =
                    self.sorted_by.and_then(|relation| registry::forgotten(relation, current))
                {
                    self.problem(problem);
                }
                steps.push(format!("as({})", current.name()));
            }
            steps.push(property.label().to_owned());
            current = property.value_shape().unwrap_or(current);
        }
        steps.join(".")
    }

    fn trail(&mut self, trail: &Trail) {
        if let Some(problem) = &trail.problem {
            self.problem(problem.clone());
        }
    }

    // Values ----------------------------------------------------------------------------------

    /// A value whose paths carry no casts: a computed field, a sort key, a stored value.
    pub fn computed(&mut self, ast: &Ast) -> Json {
        self.value(ast, None)
    }

    fn value(&mut self, ast: &Ast, casts_from: Option<&'static ShapeMeta>) -> Json {
        match ast {
            Ast::Text(text) => Json::string(text),
            Ast::Number(number) => {
                if !number.is_finite() {
                    self.problem(format!("{number} has no form in JSON."));
                }
                Json::Number(*number)
            }
            Ast::Bool(value) => Json::Bool(*value),
            Ast::Date(moment) => Json::single("@date", Json::string(moment.to_string())),
            Ast::Node(iri) => Json::single("@id", Json::string(iri)),
            Ast::Context(name, label) => {
                let mut out = Object::new();
                out.put("@ctx", Json::string(name));
                out.put_some("@path", label.as_ref().map(Json::string));
                out.into_json()
            }
            Ast::Path(path, _) => {
                let text = match casts_from {
                    Some(shape) => self.path(path, shape),
                    None => {
                        if let Some(cast) = cast_below_many(path) {
                            self.problem(format!(
                                "A computed value cannot read '{}' through a cast to {}: core loses the cast, \
                                 or fails, behind a relation with several nodes. Compute it in a query on {}.",
                                crate::handle::labels(path),
                                cast.name(),
                                cast.name()
                            ));
                        }
                        crate::handle::labels(path)
                    }
                };
                Json::single("@path", Json::String(text))
            }
            Ast::Call(name, args) => {
                let args: Vec<_> = args.iter().map(|arg| self.value(arg, casts_from)).collect();
                Json::call(name, args)
            }
            Ast::Quantified(_) => {
                self.problem(
                    "A condition on the members of a relation (any, all, none) is a condition only; it cannot be \
                     part of a computed value.",
                );
                Json::Null
            }
            Ast::Invalid(problem) => {
                self.problem(problem.clone());
                Json::Null
            }
        }
    }

    // Conditions ------------------------------------------------------------------------------

    /// The condition that chooses what an update or a delete touches. A path of an outer node in it
    /// would choose other nodes than it says, so it is refused; a select writes it as core does.
    pub fn target(&mut self, ast: &Ast, shape: &'static ShapeMeta) -> Json {
        if let Some((path, relation)) = ast.outer_path() {
            let path = match crate::handle::labels(path) {
                path if path.is_empty() => "an outer node itself".to_owned(),
                path => format!("'{path}' of an outer node"),
            };
            let relation = crate::handle::labels(relation);
            self.problem(format!(
                "The condition on the members of '{relation}' uses {path}. The store would read it off the member, \
                 and other nodes would be changed or deleted. If it does not depend on the member, put it outside \
                 some(), every() or none(); otherwise select the nodes, compare them in the program, and name the ones \
                 to change by id."
            ));
        }
        self.condition(ast, shape)
    }

    pub fn condition(&mut self, ast: &Ast, shape: &'static ShapeMeta) -> Json {
        match ast {
            Ast::Call("and", args) => {
                let parts: Vec<_> = args.iter().map(|arg| self.condition(arg, shape)).collect();
                merge(parts)
            }
            Ast::Call("or", args) => {
                Json::single("or", args.iter().map(|arg| self.condition(arg, shape)).collect())
            }
            Ast::Call("not", args) if args.len() == 1 => {
                let inner = self.condition(&args[0], shape);
                Json::single("not", inner)
            }
            Ast::Call(name @ ("in" | "not-in"), args) => match args.split_first() {
                Some((Ast::Path(path, _), members)) => {
                    let path = self.path(path, shape);
                    let members = members.iter().map(|member| self.value(member, Some(shape))).collect();
                    let word = if *name == "in" { "oneOf" } else { "notOneOf" };
                    Json::single(path, Json::single(word, members))
                }
                _ => self.value(ast, Some(shape)),
            },
            Ast::Call(sign @ ("=" | "!=" | ">" | ">=" | "<" | "<="), args) => match &args[..] {
                [Ast::Path(path, _), other] => {
                    let path = self.path(path, shape);
                    let other = self.value(other, Some(shape));
                    Json::single(path, if *sign == "=" { other } else { Json::single(*sign, other) })
                }
                _ => self.value(ast, Some(shape)),
            },
            Ast::Quantified(quantified) => self.quantified(quantified, shape),
            _ => self.value(ast, Some(shape)),
        }
    }

    fn quantified(&mut self, quantified: &Quantified, shape: &'static ShapeMeta) -> Json {
        let Quantified { path, member, predicate, negated, chain, .. } = quantified;
        let (kind, predicate) = match (negated, predicate) {
            (true, Ast::Call("not", args)) if args.len() == 1 => ("every", &args[0]),
            (true, _) => ("none", predicate),
            (false, _) => ("some", predicate),
        };
        let mut key = self.path(path, shape);
        let declared = path.last().map(|relation| member_shape(relation));
        let declared = declared.and_then(|shape| self.take(shape)).flatten();
        if declared.is_none_or(|declared| declared.id() != member.id()) {
            if let Some(problem) = path.last().and_then(|relation| registry::forgotten(relation, member)) {
                self.problem(problem);
            }
            key.push_str(&format!(".as({})", member.name()));
        }
        let mut json = Json::single(format!("{key}.{kind}"), self.condition(predicate, member));
        for (logic, link) in chain {
            let link = self.condition(link, shape);
            let word = if *logic == Logic::And { "and" } else { "or" };
            json = Json::single(word, Json::Array(vec![json, link]));
        }
        json
    }

    /// A limit or an offset.
    fn count(&mut self, value: Option<u64>) -> Option<Json> {
        value.map(|value| match Ast::count(value) {
            Ast::Number(number) => Json::Number(number),
            other => self.value(&other, None),
        })
    }

    // Fields ----------------------------------------------------------------------------------

    pub fn fields(&mut self, fields: &[RawField], shape: &'static ShapeMeta) -> Json {
        self.different_names(fields);
        fields.iter().map(|field| self.field(field, shape)).collect()
    }

    /// Refuses a name given to a field that another one has in the result: one of the two values
    /// would be lost.
    fn different_names(&mut self, fields: &[RawField]) {
        let mut seen: BTreeMap<&str, &RawField> = BTreeMap::new();
        for field in fields {
            let first = field.segments().first().map(|property| property.label());
            let Some(name) = field.name.as_deref().or(first) else { continue };
            let Some(known) = seen.insert(name, field) else { continue };
            if known.name.is_some() || field.name.is_some() {
                self.problem(format!(
                    "Two fields have the name \"{name}\" in the result: {} and {}. Give one of them another name \
                     with named().",
                    known.described(),
                    field.described()
                ));
            }
        }
    }

    fn field(&mut self, field: &RawField, shape: &'static ShapeMeta) -> Json {
        let name = field.name.as_ref().map(Json::string);
        if let Some(problem) = field.name.as_deref().and_then(name_problem) {
            self.problem(problem);
        }
        if field.name.as_deref() == Some("") {
            self.problem("The name of a field in the result cannot be empty.");
        }
        let (trail, sub, counted) = match &field.item {
            Item::Computed(ast) => {
                let mut out = Object::new();
                out.put("value", self.computed(ast));
                out.put_some("customKey", name);
                return out.into_json();
            }
            Item::Path(trail) => (trail, None, false),
            Item::Count(trail) => (trail, None, true),
            Item::Sub(trail, sub) => (trail, Some(sub), false),
        };
        self.trail(trail);
        if trail.context.is_some() {
            self.problem(context_problem("selected"));
        }
        let path = self.path(&trail.path, shape);
        let mut out = Object::new();
        if let Some(sub) = sub.filter(|sub| sub.fields.is_some()) {
            let expected = trail.path.last().and_then(|property| property.value_shape());
            if expected.is_none_or(|expected| expected.id() != sub.shape.id()) {
                out.put("shape", Json::string(sub.shape.id()));
            }
        }
        if counted {
            out.put("aggregation", Json::string("count"));
        }
        out.put_some("customKey", name);
        // Core writes the count of all nodes when a relation is filtered and then counted; any other
        // filter before a count has become a problem of the path.
        if let Some(filter) = trail.filter.as_ref().filter(|_| !counted) {
            let members = trail.path.get(filter.index).and_then(|property| property.value_shape());
            self.path_filter(filter, members.unwrap_or(shape), &mut out);
        }
        if let Some(sub) = sub {
            out.put_some("limit", self.count(sub.limit));
            out.put_some("offset", self.count(sub.offset));
            page(sub, &mut out);
        }
        let fields = sub.and_then(|sub| Some(self.fields(sub.fields.as_ref()?, sub.shape)));
        match (out.is_empty(), fields) {
            (true, None) => Json::String(path),
            (true, Some(fields)) => Json::single(path, fields),
            (false, fields) => {
                out.put_some("fields", fields);
                Json::single(path, out.into_json())
            }
        }
    }

    /// The filter of a path, whose paths start at `from`.
    fn path_filter(&mut self, filter: &PathFilter, from: &'static ShapeMeta, out: &mut Object) {
        out.put("where", self.condition(&filter.condition, from));
        out.put("whereIndex", Json::Number(filter.index as f64));
    }

    pub fn sort_path(&mut self, trail: &Trail, order: Order, shape: &'static ShapeMeta) -> Json {
        self.trail(trail);
        let path = self.path(&trail.path, shape);
        let direction = Json::string(order.as_str());
        let Some(filter) = &trail.filter else {
            return Json::single(path, direction);
        };
        // A sort key looks further than a field does: a class can give the shape too.
        let members = trail.path.get(filter.index).map(|property| member_shape(property));
        let members = members.and_then(|shape| self.take(shape)).flatten();
        let mut out = Object::new();
        out.put("direction", direction);
        self.sorted_by = trail.path.get(filter.index).copied();
        self.path_filter(filter, members.unwrap_or(shape), &mut out);
        self.sorted_by = None;
        Json::single(path, out.into_json())
    }

    fn minus(&mut self, minus: &Minus, shape: &'static ShapeMeta) -> Json {
        match minus {
            Minus::Shape(shape) => Json::single("shapeId", Json::string(shape.id())),
            Minus::Condition(condition) => Json::single("where", self.condition(condition, shape)),
            Minus::Paths(trails) => {
                for trail in trails {
                    self.trail(trail);
                    if trail.context.is_some() {
                        self.problem(context_problem("a path to leave out"));
                    }
                    if trail.filter.is_some() {
                        self.problem(
                            "minus() takes whole paths; to leave out by some of the members, give it a condition: \
                             `any`, `all` or `none`.",
                        );
                    }
                }
                let ids = |trail: &Trail| Json::strings(trail.path.iter().map(|property| property.id()));
                Json::single("propertyPaths", trails.iter().map(ids).collect())
            }
        }
    }
}

/// The shape of the first cast in a path of nodes that are below a relation with several nodes.
fn cast_below_many(path: &[&'static PropertyMeta]) -> Option<&'static ShapeMeta> {
    let several = path.iter().position(|property| !property.is_single())?;
    path[several + 1..].windows(2).find_map(|step| {
        let from = step[0].value_shape().unwrap_or(crate::builtin::root());
        let known = from.query_property(step[1].label()).is_some_and(|known| known.id() == step[1].id());
        (!known).then(|| step[1].owner())
    })
}

/// The parts of an `and` as one object when that says the same, else as a list.
fn merge(parts: Vec<Json>) -> Json {
    let mut keys: Vec<&str> = Vec::new();
    let mergeable = parts.iter().all(|part| match part {
        Json::Object(entries) => match &entries[..] {
            [(key, _)] if !["and", "or", "not"].contains(&key.as_str()) && !keys.contains(&key.as_str()) => {
                keys.push(key);
                true
            }
            _ => false,
        },
        _ => false,
    });
    if !mergeable {
        return Json::single("and", Json::Array(parts));
    }
    let entries = parts.into_iter().flat_map(|part| match part {
        Json::Object(entries) => entries,
        _ => Vec::new(),
    });
    Json::Object(entries.collect())
}

fn page(sub: &Sub, out: &mut Object) {
    if !sub.order.is_empty() {
        let keys = sub.order.iter().map(|(label, order)| Json::single(label, Json::string(order.as_str())));
        out.put("orderBy", keys.collect());
    }
}

fn start(data: &SelectData) -> Result<Encoder> {
    Error::many(ErrorKind::Query, data.problems.clone())?;
    data.shape.check()?;
    Ok(Encoder::default())
}

fn subjects(data: &SelectData, out: &mut Object) {
    out.put_some(
        "subject",
        data.subject.as_ref().map(|subject| match subject {
            Subject::Id(iri) => Json::string(iri),
            Subject::Context(name) => Json::single("@ctx", Json::string(name)),
        }),
    );
    if !data.subjects.is_empty() {
        out.put("subjects", Json::strings(&data.subjects));
    }
}

fn graphs_and_transaction(data: &SelectData, out: &mut Object) {
    if data.nobody {
        out.put("nullSubject", Json::Bool(true));
    }
    if !data.graphs.is_empty() {
        out.put("graphs", Json::strings(&data.graphs));
    }
    out.put_some("txId", data.transaction.0.as_ref().map(Json::string));
}

fn minus_entries(data: &SelectData, encoder: &mut Encoder, out: &mut Object) {
    if !data.minus.is_empty() {
        out.put("minusEntries", data.minus.iter().map(|minus| encoder.minus(minus, data.shape)).collect());
    }
}

pub(crate) fn select(data: &SelectData, grouping: Option<&Grouping>) -> Result<Json> {
    let mut encoder = start(data)?;
    let mut out = envelope();
    out.put("shape", Json::string(data.shape.id()));
    let mut requires = data.aggregates();
    let early = !requires.is_empty();
    if grouping.is_some() {
        requires.insert(0, "groupBy");
    }
    let operation = |out: &mut Object| {
        out.put("op", Json::string("select"));
        out.put("requires", Json::strings(requires.iter().copied()));
    };
    if early {
        operation(&mut out);
    }
    if data.fields.is_some() || !data.preloads.is_empty() {
        let mut fields = data.fields.clone().unwrap_or_default();
        fields.extend(data.preloads.iter().cloned());
        out.put("fields", encoder.fields(&fields, data.shape));
    }
    out.put_some("limit", encoder.count(data.limit));
    out.put_some("offset", encoder.count(data.offset));
    subjects(data, &mut out);
    if data.one {
        out.put("one", Json::Bool(true));
    }
    out.put_some("where", data.filter.as_ref().map(|filter| encoder.condition(filter, data.shape)));
    if !data.order.is_empty() {
        let keys = data.order.iter().map(|(key, order)| key.write(*order, data.shape, &mut encoder));
        out.put("sortBy", keys.collect());
    }
    minus_entries(data, &mut encoder, &mut out);
    graphs_and_transaction(data, &mut out);
    if let Some(grouping) = grouping {
        if !early {
            operation(&mut out);
        }
        out.put("groupBy", Json::strings(&grouping.keys));
        out.put_some("having", grouping.having.as_ref().map(|having| encoder.condition(having, data.shape)));
        if !grouping.order.is_empty() {
            let keys = grouping.order.iter().map(|(name, order)| {
                let mut key = Object::new();
                key.put("field", Json::string(name));
                key.put("direction", Json::string(order.as_str()));
                key.into_json()
            });
            out.put("groupOrderBy", keys.collect());
        }
        out.put_some("txId", grouping.transaction.0.as_ref().map(Json::string));
    }
    encoder.finish()?;
    Ok(out.into_json())
}

/// A count or an ask: the select without what it selects, sorts and pages by.
pub(crate) fn answer(data: &SelectData, op: &str, named: bool) -> Result<Json> {
    let mut encoder = start(data)?;
    let mut out = envelope();
    out.put("op", Json::string(op));
    if named {
        out.put("shape", Json::string(data.shape.id()));
    }
    subjects(data, &mut out);
    out.put_some("where", data.filter.as_ref().map(|filter| encoder.condition(filter, data.shape)));
    minus_entries(data, &mut encoder, &mut out);
    graphs_and_transaction(data, &mut out);
    encoder.finish()?;
    Ok(out.into_json())
}
