//! Queries as DSL-JSON. The order of the keys is part of the wire.

use std::collections::{BTreeMap, BTreeSet};

use crate::ast::{Ast, Logic, Quantified, Scope};
use crate::error::{Error, ErrorKind, Result};
use crate::extension;
use crate::group::Grouping;
use crate::handle::{context_problem, member_shape, PathFilter, Trail};
use crate::json::{Json, Object};
use crate::meta::{name_problem, NodeKind, PropertyMeta, ShapeMeta};
use crate::ontologies::xsd;
use crate::registry;
use crate::select::{Minus, Order, SelectData, Subject};
use crate::selection::{Item, RawField, Sub};
use crate::WIRE_VERSION;

/// Writes the parts of a query and keeps what is wrong with them.
pub(crate) struct Encoder {
    problems: Vec<String>,
    /// The nodes that what is written can speak of, the innermost last.
    frames: Vec<Frame>,
    /// The relation whose filter is written, in a sort key.
    sorted_by: Option<&'static PropertyMeta>,
    /// The extensions whose functions were written.
    pub extensions: BTreeSet<&'static str>,
}

/// A node that a part of a query is about.
struct Frame {
    /// The closures that speak of it.
    scopes: Vec<Scope>,
    shape: &'static ShapeMeta,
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
    /// For what is said of a node with this shape.
    pub fn about(scope: Scope, shape: &'static ShapeMeta) -> Self {
        Encoder {
            problems: Vec::new(),
            frames: vec![Frame { scopes: vec![scope], shape }],
            sorted_by: None,
            extensions: BTreeSet::new(),
        }
    }

    /// Writes what is said of a node further in.
    pub fn inside<T>(
        &mut self,
        scopes: Vec<Scope>,
        shape: &'static ShapeMeta,
        write: impl FnOnce(&mut Self) -> T,
    ) -> T {
        self.frames.push(Frame { scopes, shape });
        let written = write(self);
        self.frames.pop();
        written
    }

    /// Writes what is said of the same node by closures with scopes of their own.
    pub fn as_said_by<T>(&mut self, scopes: &[Scope], write: impl FnOnce(&mut Self) -> T) -> T {
        let known = self.innermost().scopes.len();
        self.innermost().scopes.extend(scopes);
        let written = write(self);
        self.innermost().scopes.truncate(known);
        written
    }

    /// Writes data of a node that nothing outside of it can be used in.
    pub fn apart<T>(
        &mut self,
        scope: Scope,
        shape: &'static ShapeMeta,
        write: impl FnOnce(&mut Self) -> T,
    ) -> T {
        let around = std::mem::replace(&mut self.frames, vec![Frame { scopes: vec![scope], shape }]);
        let written = write(self);
        self.frames = around;
        written
    }

    fn innermost(&mut self) -> &mut Frame {
        self.frames.last_mut().expect("a query is about a node")
    }

    fn shape(&self) -> &'static ShapeMeta {
        self.frames.last().expect("a query is about a node").shape
    }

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

    /// A path that starts at the node with this scope, with a `^` for every node that is left.
    pub fn path(&mut self, path: &[&'static PropertyMeta], scope: Scope) -> String {
        let is_here = |frame: &Frame| scope == Scope::INNERMOST || frame.scopes.contains(&scope);
        let Some((left, frame)) = self.frames.iter().rev().enumerate().find(|(_, frame)| is_here(frame))
        else {
            let what = match crate::handle::labels(path) {
                path if path.is_empty() => "A node".to_owned(),
                path => format!("'{path}'"),
            };
            self.problem(format!(
                "{what} belongs to another query, or to a closure that has returned. Use the parameters of this \
                 query and of the closures around this place."
            ));
            // No other path is written like this one.
            return format!("{scope:?}.{}", crate::handle::labels(path));
        };
        let own = self.path_from(path, frame.shape);
        let steps = std::iter::repeat_n("^", left).chain((!own.is_empty()).then_some(own.as_str()));
        steps.collect::<Vec<_>>().join(".")
    }

    /// A path that starts at `shape`. Where it takes a property the shape before it does not have,
    /// it says which shape the property is of.
    fn path_from(&mut self, path: &[&'static PropertyMeta], shape: &'static ShapeMeta) -> String {
        let mut current = shape;
        let mut steps = Vec::new();
        for property in path {
            let known = current.query_property(property.label());
            if crate::builtin::is_match(property) {
                // It starts anew, whatever node comes before it.
            } else if known.is_none_or(|known| known.id() != property.id()) {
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

    pub fn value(&mut self, ast: &Ast) -> Json {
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
            Ast::Node(iri) => Json::single("@id", Json::string(crate::iri::exact(iri.clone()))),
            Ast::Typed { text, datatype } => {
                if datatype.is_empty() {
                    self.problem("A typed literal needs its datatype as an IRI string.");
                }
                let mut out = Object::new();
                out.put("@value", Json::string(text));
                out.put("@type", Json::string(datatype));
                out.into_json()
            }
            Ast::Context { name, property, value } => {
                let property = property.map(|property| self.path_from(&[property], self.shape()));
                Json::Context { name: name.clone(), property, value: value.clone() }
            }
            Ast::Path(path, scope, _) => {
                let text = self.path(path, *scope);
                Json::single("@path", Json::String(text))
            }
            Ast::Call(name, args) => {
                self.days(args);
                self.extensions.extend(extension::of_function(name));
                if let "and" | "or" | "not" = *name {
                    args.iter().for_each(|arg| self.no_condition(arg, false));
                }
                let args: Vec<_> = args.iter().map(|arg| self.value(arg)).collect();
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

    /// Refuses to compare a property that holds days with a moment: which day that is depends on where
    /// one stands.
    fn days(&mut self, args: &[Ast]) {
        let day = args.iter().find_map(|arg| match arg {
            Ast::Path(path, _, _) => {
                path.last().filter(|property| property.datatype() == Some(xsd::date.as_str()))
            }
            _ => None,
        });
        let moment = args.iter().find_map(|arg| match arg {
            Ast::Date(moment) if !moment.is_midnight() => Some(moment),
            _ => None,
        });
        if let (Some(day), Some(moment)) = (day, moment) {
            self.problem(format!(
                "'{}' holds days, and {moment} is a moment: compare it with a `Date`.",
                day.label()
            ));
        }
    }

    /// Refuses a path that cannot be true or false. One that states no datatype may hold a boolean; as
    /// the whole of a condition it is more likely a mistake.
    fn no_condition(&mut self, ast: &Ast, alone: bool) {
        let what = match ast {
            Ast::Path(path, _, _) => path.last().copied(),
            Ast::Context { property, .. } => *property,
            _ => return,
        };
        let what = match what {
            None => "a node".to_owned(),
            Some(property) => match property.datatype() {
                Some(datatype) if datatype == xsd::boolean.as_str() => return,
                Some(datatype) => format!("'{}', which holds values of <{datatype}>,", property.label()),
                None if !is_literal(property) => format!("the relation '{}'", property.label()),
                None if alone => format!("'{}', which states no datatype,", property.label()),
                None => return,
            },
        };
        self.problem(format!(
            "Not a condition: {what} is neither true nor false. A condition is a comparison, `some`, `every` or \
             `none` of a relation, or a property that holds `xsd:boolean`."
        ));
    }

    pub fn condition(&mut self, ast: &Ast) -> Json {
        if let Ast::Call(_, args) = ast {
            self.days(args);
        }
        match ast {
            // Beside a property that is a condition itself, the others have no shorter form.
            Ast::Call("and" | "or" | "not", args) if args.iter().any(is_path) => self.value(ast),
            path if is_path(path) => {
                self.no_condition(path, true);
                Json::call("and", vec![self.value(path)])
            }
            Ast::Call("and", args) => {
                let parts: Vec<_> = args.iter().map(|arg| self.condition(arg)).collect();
                merge(parts)
            }
            Ast::Call("or", args) => Json::single("or", args.iter().map(|arg| self.condition(arg)).collect()),
            Ast::Call("not", args) if args.len() == 1 => {
                let inner = self.condition(&args[0]);
                Json::single("not", inner)
            }
            Ast::Call(name @ ("in" | "not-in"), args) => match args.split_first() {
                Some((Ast::Path(path, scope, _), members)) => {
                    let path = self.path(path, *scope);
                    let members = members.iter().map(|member| self.value(member)).collect();
                    let word = if *name == "in" { "oneOf" } else { "notOneOf" };
                    Json::single(path, Json::single(word, members))
                }
                _ => self.value(ast),
            },
            Ast::Call(sign @ ("=" | "!=" | ">" | ">=" | "<" | "<="), args) => match &args[..] {
                [Ast::Path(path, scope, _), other] => {
                    let path = self.path(path, *scope);
                    let other = self.value(other);
                    Json::single(path, if *sign == "=" { other } else { Json::single(*sign, other) })
                }
                _ => self.value(ast),
            },
            Ast::Quantified(quantified) => self.quantified(quantified),
            _ => self.value(ast),
        }
    }

    fn quantified(&mut self, quantified: &Quantified) -> Json {
        let Quantified { path, scope, member, members, predicate, negated, chain, .. } = quantified;
        let (kind, predicate) = match (negated, predicate) {
            (true, Ast::Call("not", args)) if args.len() == 1 => ("every", &args[0]),
            (true, _) => ("none", predicate),
            (false, _) => ("some", predicate),
        };
        let mut key = self.path(path, *scope);
        let declared = path.last().map(|relation| member_shape(relation));
        let declared = declared.and_then(|shape| self.take(shape)).flatten();
        if declared.is_none_or(|declared| declared.id() != member.id()) {
            if let Some(problem) = path.last().and_then(|relation| registry::forgotten(relation, member)) {
                self.problem(problem);
            }
            key.push_str(&format!(".as({})", member.name()));
        }
        let predicate = self.inside(members.clone(), member, |inner| inner.condition(predicate));
        let mut json = Json::single(format!("{key}.{kind}"), predicate);
        for (logic, link) in chain {
            let link = self.condition(link);
            let word = if *logic == Logic::And { "and" } else { "or" };
            json = Json::single(word, Json::Array(vec![json, link]));
        }
        json
    }

    /// A limit or an offset.
    fn count(&mut self, value: Option<u64>) -> Option<Json> {
        value.map(|value| match Ast::count(value) {
            Ast::Number(number) => Json::Number(number),
            other => self.value(&other),
        })
    }

    // Fields ----------------------------------------------------------------------------------

    pub fn fields(&mut self, fields: &[RawField]) -> Json {
        self.different_names(fields);
        fields.iter().map(|field| self.field(field)).collect()
    }

    pub fn field(&mut self, field: &RawField) -> Json {
        self.as_said_by(&field.scopes, |encoder| encoder.write_field(field))
    }

    /// Refuses a name given to a field that another one has in the result: one of the two values
    /// would be lost.
    fn different_names(&mut self, fields: &[RawField]) {
        let mut seen: BTreeMap<&str, &RawField> = BTreeMap::new();
        for field in fields {
            let first = field.first_label();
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

    fn write_field(&mut self, field: &RawField) -> Json {
        let name = field.name.as_ref().map(Json::string);
        if let Some(problem) = field.name.as_deref().and_then(name_problem) {
            self.problem(problem);
        }
        if field.name.as_deref() == Some("") {
            self.problem("The name of a field in the result cannot be empty.");
        }
        let (trail, sub, counted) = match &field.item {
            Item::Computed(ast) => return self.computed(ast, name),
            Item::Outer(trail) => return self.computed(&trail.to_ast(), name),
            Item::Path(trail) => (trail, None, false),
            Item::Count(trail) => (trail, None, true),
            Item::Sub(trail, sub) => (trail, Some(sub), false),
        };
        self.trail(trail);
        if trail.context.is_some() {
            self.problem(context_problem("selected"));
        }
        let path = self.path(&trail.path, trail.scope);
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
        if counted {
            self.no_shared_name(trail.shared.as_deref(), "counts");
        } else {
            out.put_some("sharedAs", trail.shared.as_ref().map(Json::string));
        }
        if let Some(filter) = &trail.filter {
            let members = trail.path.get(filter.index).and_then(|property| property.value_shape());
            self.path_filter(filter, members, &mut out);
        }
        if let Some(sub) = sub {
            out.put_some("limit", self.count(sub.limit));
            out.put_some("offset", self.count(sub.offset));
            page(sub, &mut out);
        }
        let fields = sub.and_then(|sub| {
            let fields = sub.fields.as_ref()?;
            Some(self.inside(Vec::new(), sub.shape, |inner| inner.fields(fields)))
        });
        match (out.is_empty(), fields) {
            (true, None) => Json::String(path),
            (true, Some(fields)) => Json::single(path, fields),
            (false, fields) => {
                out.put_some("fields", fields);
                Json::single(path, out.into_json())
            }
        }
    }

    fn computed(&mut self, ast: &Ast, name: Option<Json>) -> Json {
        self.no_shared_name(ast.shared_name(), "computed values, and values of a node around");
        let mut out = Object::new();
        out.put("value", self.value(ast));
        out.put_some("customKey", name);
        out.into_json()
    }

    /// Refuses a name of a shared node where the wire has no place for it: without it the rows would not
    /// have to agree.
    fn no_shared_name(&mut self, name: Option<&str>, what: &str) {
        if let Some(name) = name {
            self.problem(format!(
                "shared_as(\"{name}\") names the end of a path that is selected as it is; {what} have no such name. \
                 Compare them in where_() instead."
            ));
        }
    }

    /// The filter of a path, whose members have the shape `from`; literals have none.
    fn path_filter(&mut self, filter: &PathFilter, from: Option<&'static ShapeMeta>, out: &mut Object) {
        let from = from.unwrap_or(self.shape());
        out.put("where", self.inside(vec![filter.scope], from, |inner| inner.condition(&filter.condition)));
        out.put("whereIndex", Json::Number(filter.index as f64));
    }

    pub fn sort_path(&mut self, trail: &Trail, order: Order) -> Json {
        self.trail(trail);
        self.no_shared_name(trail.shared.as_deref(), "sort keys");
        let path = self.path(&trail.path, trail.scope);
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
        self.path_filter(filter, members, &mut out);
        self.sorted_by = None;
        Json::single(path, out.into_json())
    }

    fn minus(&mut self, minus: &Minus) -> Json {
        match minus {
            Minus::Shape(shape) => Json::single("shapeId", Json::string(shape.id())),
            Minus::Condition(condition) => Json::single("where", self.condition(condition)),
            Minus::Paths(trails) => {
                for trail in trails {
                    self.trail(trail);
                    // It is written in another way, and refused all the same when it is of another node.
                    self.path(&trail.path, trail.scope);
                    self.no_shared_name(trail.shared.as_deref(), "paths to leave out");
                    if trail.path.iter().any(|property| crate::builtin::is_match(property)) {
                        self.problem(
                            "minus() cannot leave out by the nodes of match_all() as a path: give it a condition, \
                             `Shape::match_all().some_exist()`.",
                        );
                    }
                    if trail.context.is_some() {
                        self.problem(context_problem("a path to leave out"));
                    }
                    if trail.filter.is_some() {
                        self.problem(
                            "minus() takes whole paths; to leave out by some of the members, give it a condition: \
                             `some`, `every` or `none`.",
                        );
                    }
                }
                let ids = |trail: &Trail| Json::strings(trail.path.iter().map(|property| property.id()));
                Json::single("propertyPaths", trails.iter().map(ids).collect())
            }
        }
    }
}

/// Two different values that an answer has under one key, as neither has a name. The wire takes such
/// a query, and one of the values would be read as both.
pub(crate) fn shared_key<'a>(
    fields: impl IntoIterator<Item = &'a RawField>,
    shape: &'static ShapeMeta,
) -> Option<String> {
    let mut seen: BTreeMap<String, (&RawField, bool, String)> = BTreeMap::new();
    for field in fields {
        if let Item::Sub(_, sub) = &field.item {
            if let Some(problem) = shared_key(sub.fields.iter().flatten(), sub.shape) {
                return Some(problem);
            }
        }
        let is_value = matches!(field.item, Item::Computed(_) | Item::Outer(_));
        if !is_value && field.segments().len() != 1 {
            continue;
        }
        let written = Encoder::about(Scope::INNERMOST, shape).field(field).to_text();
        match seen.get(&field.key()) {
            Some((known, known_is_value, other)) if (is_value || *known_is_value) && *other != written => {
                return Some(format!(
                    "Two fields have the name \"{}\" in the result: {} and {}. Give one of them another name \
                     with named().",
                    field.key(),
                    known.described(),
                    field.described()
                ));
            }
            Some(_) => {}
            None => {
                seen.insert(field.key(), (field, is_value, written));
            }
        }
    }
    None
}

/// Whether it is the value of a property, or a node.
fn is_path(ast: &Ast) -> bool {
    matches!(ast, Ast::Path(..) | Ast::Context { .. })
}

/// Whether the property holds literals and says so.
pub(crate) fn is_literal(property: &PropertyMeta) -> bool {
    let names_nodes = property.value_shape().is_some() || property.class().is_some();
    let kind = property.node_kind();
    property.datatype().is_some() || (!names_nodes && kind.is_none_or(|kind| kind == NodeKind::Literal))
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
    Ok(Encoder::about(data.scope, data.shape))
}

fn subjects(data: &SelectData, out: &mut Object) {
    out.put_some(
        "subject",
        data.subject.as_ref().map(|subject| match subject {
            Subject::Id(iri) => Json::string(iri),
            Subject::Context(name) => Json::Context { name: name.clone(), property: None, value: None },
        }),
    );
    out.put_some("subjects", data.subjects.as_ref().map(Json::strings));
}

fn graphs_and_transaction(data: &SelectData, out: &mut Object) {
    if data.is_of_nobody() {
        out.put("nullSubject", Json::Bool(true));
    }
    if !data.graphs.is_empty() {
        out.put("graphs", Json::strings(&data.graphs));
    }
    out.put_some("txId", data.transaction.0.as_ref().map(Json::string));
}

fn minus_entries(data: &SelectData, encoder: &mut Encoder, out: &mut Object) {
    if !data.minus.is_empty() {
        out.put("minusEntries", data.minus.iter().map(|minus| encoder.minus(minus)).collect());
    }
}

pub(crate) fn select(data: &SelectData, grouping: Option<&Grouping>) -> Result<Json> {
    let mut encoder = start(data)?;
    let mut out = envelope();
    out.put("shape", Json::string(data.shape.id()));
    let mut requires = data.aggregates();
    requires.extend(data.shared_name().map(|_| "sharedNodes"));
    if grouping.is_some() {
        // Here core puts the shared nodes in front, and not after `min` and `max`.
        let shared = requires.iter().position(|name| *name == "sharedNodes");
        if let Some(shared) = shared {
            requires.remove(shared);
        }
        requires.insert(0, "groupBy");
        if shared.is_some() {
            requires.insert(0, "sharedNodes");
        }
    }
    if data.fields.is_some() || !data.preloads.is_empty() {
        let mut fields = data.fields.clone().unwrap_or_default();
        fields.extend(data.preloads.iter().cloned());
        out.put("fields", encoder.fields(&fields));
    }
    out.put_some("limit", encoder.count(data.limit));
    out.put_some("offset", encoder.count(data.offset));
    subjects(data, &mut out);
    if data.one {
        out.put("one", Json::Bool(true));
    }
    out.put_some("where", data.filter.as_ref().map(|filter| encoder.condition(filter)));
    if !data.order.is_empty() {
        let keys = data.order.iter().map(|(key, order)| key.write(*order, &mut encoder));
        out.put("sortBy", keys.collect());
    }
    minus_entries(data, &mut encoder, &mut out);
    graphs_and_transaction(data, &mut out);
    if let Some(grouping) = grouping {
        out.put("groupBy", Json::strings(&grouping.keys));
        // A condition on the groups speaks of the fields.
        let fields = data.fields.iter().flatten().flat_map(|field| &field.scopes);
        encoder.innermost().scopes.extend(fields);
        out.put_some("having", grouping.having.as_ref().map(|having| encoder.condition(having)));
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
    let extensions = std::mem::take(&mut encoder.extensions);
    // What only groups its nodes says so at the end of the select; any other need stands in front.
    let grouped_only = extensions.is_empty() && requires == ["groupBy"];
    requires.extend(extensions);
    if !requires.is_empty() {
        let place =
            if grouped_only { out.place_of("groupBy") } else { out.place_of("shape").map(|at| at + 1) };
        let needs = Json::strings(requires);
        out.put_at(place, [("op", Json::string("select")), ("requires", needs)]);
    }
    encoder.finish()?;
    Ok(out.into_json())
}

/// Says after the `op` which extensions a store needs, when there are any.
pub(crate) fn needs(encoder: &Encoder, out: &mut Object) {
    if !encoder.extensions.is_empty() {
        let names = Json::strings(encoder.extensions.iter().copied());
        let place = out.place_of("op").map(|at| at + 1);
        out.put_at(place, [("requires", names)]);
    }
}

/// A count or an ask: the select without what it selects, sorts and pages by.
pub(crate) fn answer(data: &SelectData, op: &str, named: bool) -> Result<Json> {
    let mut encoder = start(data)?;
    if let Some(name) = data.shared_name() {
        encoder.problem(format!(
            "This select has paths that end at one node (shared_as(\"{name}\")), which a count or an ask cannot \
             hold. Compare them in its where_() instead."
        ));
    }
    let mut out = envelope();
    out.put("op", Json::string(op));
    if named {
        out.put("shape", Json::string(data.shape.id()));
    }
    subjects(data, &mut out);
    out.put_some("where", data.filter.as_ref().map(|filter| encoder.condition(filter)));
    minus_entries(data, &mut encoder, &mut out);
    graphs_and_transaction(data, &mut out);
    needs(&encoder, &mut out);
    encoder.finish()?;
    Ok(out.into_json())
}
