//! What a store answers, checked against the query and read into Rust values.
//!
//! It goes in two steps. A [`Layout`] knows from the fields of the query where each value is and
//! what it may be; it checks the JSON and brings it into one form. The closures of the fields then
//! take the Rust values out of it.

use std::fmt;
use std::marker::PhantomData;
use std::ops::Deref;
use std::sync::Arc;

use serde_json::{Map, Value};

use crate::ast::Scope;
use crate::date::{Date, DateTime};
use crate::graph::GraphResult;
use crate::iri::Iri;
use crate::literal::TypedLiteral;
use crate::meta::{NodeKind, PropertyMeta, ShapeMeta};
use crate::mutation::DeleteResponse;
use crate::ontologies::xsd;
use crate::selection::{Item, RawField};
use crate::triples::{Term, Triple};

/// An answer that is not what the query asked for: a text where the shape has a number, a row
/// without an id. Nothing of such an answer is given out.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Misfit {
    field: String,
    problem: String,
}

impl Misfit {
    pub(crate) fn new(problem: impl Into<String>) -> Self {
        Misfit { field: String::new(), problem: problem.into() }
    }

    /// Where it is, one step further out.
    pub(crate) fn inside(mut self, step: &str) -> Self {
        self.field = match self.field.as_str() {
            "" => step.to_owned(),
            inner if inner.starts_with('[') => format!("{step}{inner}"),
            inner => format!("{step}.{inner}"),
        };
        self
    }

    /// The field, with the rows before it: `[2].friends[0].name`. Empty for the answer as a whole.
    pub fn field(&self) -> &str {
        &self.field
    }
}

impl fmt::Display for Misfit {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self.field.as_str() {
            "" => write!(f, "The answer does not fit the query: {}.", self.problem),
            field => write!(f, "The answer does not fit the query: \"{field}\" {}.", self.problem),
        }
    }
}

impl std::error::Error for Misfit {}

pub(crate) type Read<T> = Result<T, Misfit>;

/// Reads the answer of a query.
pub type AnswerReader<A> = Arc<dyn Fn(Value) -> Read<A> + Send + Sync>;

/// One node that a query found: its id, and the selected fields as `T`.
///
/// It stands in for the fields: `row.name` is `row.fields.name`, and `row.0` is `row.fields.0`.
#[derive(Clone, Debug, PartialEq)]
pub struct Row<T> {
    /// The id of the node.
    pub id: Iri,
    /// What was selected.
    pub fields: T,
}

impl<T> Deref for Row<T> {
    type Target = T;
    fn deref(&self) -> &T {
        &self.fields
    }
}

/// What a value is, for a message.
pub(crate) fn describe(value: &Value) -> &'static str {
    match value {
        Value::Null => "null",
        Value::Bool(_) => "a boolean",
        Value::Number(_) => "a number",
        Value::String(_) => "a text",
        Value::Array(_) => "a list",
        Value::Object(_) => "an object",
    }
}

fn expected(what: &str, value: &Value) -> Misfit {
    Misfit::new(format!("is {} where {what} belongs", describe(value)))
}

// ---------------------------------------------------------------------------------------------
// The layout of a row
// ---------------------------------------------------------------------------------------------

/// Where the values of a query are in its rows.
#[derive(Clone, Debug)]
pub(crate) struct Layout {
    places: Vec<Place>,
    /// A row of a grouped select stands for no node.
    grouped: bool,
}

#[derive(Clone, Debug)]
struct Place {
    key: String,
    many: bool,
    /// The last step was filtered: a store may say "nothing" with an empty list.
    filtered: bool,
    kind: Kind,
}

#[derive(Clone, Debug)]
enum Kind {
    /// Nodes, with the fields read of them.
    Nodes(Vec<Place>),
    Literal(Option<String>),
    /// Nodes or literals.
    Open,
    Count,
    Computed,
}

impl Kind {
    fn of(property: &PropertyMeta) -> Self {
        let names_nodes = matches!(
            property.node_kind(),
            Some(NodeKind::Iri | NodeKind::BlankNode | NodeKind::BlankNodeOrIri)
        );
        if property.is_list() {
            // The shape says nothing of the members; the type of the property does.
            Kind::Open
        } else if property.datatype().is_some() || property.node_kind() == Some(NodeKind::Literal) {
            Kind::Literal(property.datatype().map(str::to_owned))
        } else if names_nodes || property.value_shape().is_some() || property.class().is_some() {
            Kind::Nodes(Vec::new())
        } else {
            Kind::Open
        }
    }
}

impl Layout {
    pub fn rows<'a>(fields: impl IntoIterator<Item = &'a RawField>) -> Self {
        let mut places = Vec::new();
        fields.into_iter().for_each(|field| lay(&mut places, field));
        Layout { places, grouped: false }
    }

    pub fn groups<'a>(fields: impl IntoIterator<Item = &'a RawField>) -> Self {
        let place = |field: &RawField| {
            let kind = match &field.item {
                Item::Path(trail) => trail.path.last().map_or(Kind::Open, |property| Kind::of(property)),
                Item::Count(_) => Kind::Count,
                Item::Computed(_) | Item::Sub(..) | Item::Outer(_) => Kind::Computed,
            };
            Place { key: field.key(), many: false, filtered: false, kind }
        };
        Layout { places: fields.into_iter().map(place).collect(), grouped: true }
    }

    /// Checks an answer of rows, or of one row at most.
    pub fn check(&self, answer: Value, list: bool) -> Read<Value> {
        match list {
            true => self.check_all(answer).map(Value::Array),
            false => self.check_one(answer).map(|row| row.unwrap_or(Value::Null)),
        }
    }

    /// Checks the rows of an answer.
    pub fn check_all(&self, answer: Value) -> Read<Vec<Value>> {
        let Value::Array(rows) = answer else { return Err(expected("a list of rows", &answer)) };
        let check = |(index, row)| self.row(row).map_err(|misfit| misfit.inside(&format!("[{index}]")));
        rows.into_iter().enumerate().map(check).collect()
    }

    /// Checks the one row of an answer, or that there is none.
    pub fn check_one(&self, answer: Value) -> Read<Option<Value>> {
        match answer {
            Value::Null => Ok(None),
            row => self.row(row).map(Some),
        }
    }

    fn row(&self, row: Value) -> Read<Value> {
        let Value::Object(mut row) = row else { return Err(expected("a row", &row)) };
        check_row(&self.places, &mut row, !self.grouped)
    }
}

/// Adds the place of a field to the places of a row, inside those that are there.
fn lay(places: &mut Vec<Place>, field: &RawField) {
    let (path, last) = match &field.item {
        Item::Computed(_) => {
            return add(
                places,
                Place { key: field.key(), many: false, filtered: false, kind: Kind::Computed },
            )
        }
        Item::Outer(trail) => {
            let kind = trail.path.last().map_or(Kind::Open, |property| Kind::of(property));
            return add(places, Place { key: field.key(), many: false, filtered: false, kind });
        }
        Item::Path(trail) if trail.path.is_empty() => {
            return add(
                places,
                Place { key: field.key(), many: false, filtered: false, kind: Kind::Nodes(Vec::new()) },
            )
        }
        Item::Path(trail) | Item::Count(trail) | Item::Sub(trail, _) => (&trail.path, field.key()),
    };
    let mut inner = places;
    let Some((end, before)) = path.split_last() else {
        // A sub-select of the node itself reads more of the same row.
        if let Item::Sub(_, sub) = &field.item {
            sub.fields.iter().flatten().for_each(|field| lay(inner, field));
        }
        return;
    };
    for property in before {
        inner = nodes(inner, property.label(), many(property));
    }
    match &field.item {
        Item::Sub(_, sub) => {
            let inner = nodes(inner, &last, many(end));
            sub.fields.iter().flatten().for_each(|field| lay(inner, field));
        }
        Item::Count(_) => add(inner, Place { key: last, many: false, filtered: false, kind: Kind::Count }),
        _ => {
            let kind = Kind::of(end);
            let literal = matches!(kind, Kind::Literal(_));
            let filtered = field.is_filtered();
            // A store gives one value of a filtered literal, however many there are.
            let many = many(end) && !(filtered && literal);
            add(inner, Place { key: last, many, filtered, kind });
        }
    }
}

fn many(property: &PropertyMeta) -> bool {
    property.is_list() || !property.is_single()
}

fn add(places: &mut Vec<Place>, place: Place) {
    match places.iter_mut().find(|known| known.key == place.key) {
        Some(known) if matches!((&known.kind, &place.kind), (Kind::Nodes(_), Kind::Nodes(_))) => {
            known.filtered |= place.filtered;
        }
        Some(known) => *known = place,
        None => places.push(place),
    }
}

/// The places in the rows of a relation.
fn nodes<'a>(places: &'a mut Vec<Place>, key: &str, many: bool) -> &'a mut Vec<Place> {
    let index = places.iter().position(|place| place.key == key).unwrap_or_else(|| {
        let kind = Kind::Nodes(Vec::new());
        places.push(Place { key: key.to_owned(), many, filtered: true, kind });
        places.len() - 1
    });
    let place = &mut places[index];
    if !matches!(place.kind, Kind::Nodes(_)) {
        place.kind = Kind::Nodes(Vec::new());
    }
    match &mut place.kind {
        Kind::Nodes(inner) => inner,
        _ => unreachable!("the kind was just set"),
    }
}

/// Keeps what was asked for and says what does not fit.
fn check_row(places: &[Place], row: &mut Map<String, Value>, is_node: bool) -> Read<Value> {
    let mut checked = Map::new();
    if is_node {
        match row.remove("id") {
            Some(Value::String(id)) => checked.insert("id".to_owned(), Value::String(id)),
            Some(other) => return Err(expected("the id of a node", &other).inside("id")),
            None => return Err(Misfit::new("is missing: a row has the id of its node").inside("id")),
        };
    }
    for place in places {
        let value = place.check(row.remove(&place.key)).map_err(|misfit| misfit.inside(&place.key))?;
        checked.insert(place.key.clone(), value);
    }
    Ok(Value::Object(checked))
}

impl Place {
    fn check(&self, value: Option<Value>) -> Read<Value> {
        let value = match (value, &self.kind) {
            // Every store has a value for these, or says `null`.
            (None, Kind::Computed) => return Err(Misfit::new("is missing: the store computed nothing")),
            (value, _) => value.unwrap_or(Value::Null),
        };
        match value {
            Value::Null if self.many => Ok(Value::Array(Vec::new())),
            Value::Null if matches!(self.kind, Kind::Count) => {
                Err(Misfit::new("is null where a count belongs"))
            }
            Value::Null => Ok(Value::Null),
            Value::Array(items) if self.many => {
                let check =
                    |(index, item)| self.one(item).map_err(|misfit| misfit.inside(&format!("[{index}]")));
                items.into_iter().enumerate().map(check).collect()
            }
            Value::Array(items) if self.filtered && items.is_empty() => Ok(Value::Null),
            value if self.many => Err(expected("a list", &value)),
            value => self.one(value),
        }
    }

    fn one(&self, value: Value) -> Read<Value> {
        match (&self.kind, value) {
            (Kind::Nodes(places), Value::Object(mut row)) => check_row(places, &mut row, true),
            (Kind::Nodes(_), value) => Err(expected("a node", &value)),
            (Kind::Count, value) => whole(&value, 0).map(|_| value).ok_or_else(|| Misfit::new("is no count")),
            (Kind::Literal(Some(datatype)), value) => literal(datatype, value),
            (Kind::Literal(None) | Kind::Open | Kind::Computed, value) => match value {
                value if TypedLiteral::of_answer(&value).is_some() => Ok(in_one_form(value)),
                Value::Object(mut object) if object.contains_key("id") => check_row(&[], &mut object, true),
                Value::Object(_) => moment(&value).map(|moment| Value::String(moment.to_string())),
                Value::Array(_) | Value::Null => Err(expected("one value", &value)),
                value => Ok(value),
            },
        }
    }
}

fn whole(value: &Value, from: i64) -> Option<i64> {
    const LIMIT: f64 = 9_223_372_036_854_775_808.0;
    // JSON writers of other languages give whole numbers as `3.0` or `1e3` too.
    let float = || {
        let float = value.as_f64().filter(|_| value.is_f64())?;
        (float.fract() == 0.0 && (-LIMIT..LIMIT).contains(&float)).then_some(float as i64)
    };
    value.as_i64().or_else(float).filter(|number| *number >= from)
}

/// A date as the servers of core write it, or as text.
fn moment(value: &Value) -> Read<DateTime> {
    let text = match value {
        Value::String(text) => Some(text),
        Value::Object(object) if object.len() == 1 => match object.get("__dt") {
            Some(Value::String(text)) => Some(text),
            _ => None,
        },
        _ => None,
    };
    let text = text.ok_or_else(|| expected("a date", value))?;
    DateTime::parse(text).map_err(|invalid| Misfit::new(format!("is {invalid}")))
}

/// The local name of a datatype of XML Schema.
fn xsd_name(datatype: &str) -> Option<&str> {
    datatype.strip_prefix(xsd::NAMESPACE)
}

/// A literal with its datatype in the one form that answers have; any other value as it is.
fn in_one_form(value: Value) -> Value {
    TypedLiteral::of_answer(&value).map_or(value, |literal| literal.to_answer())
}

fn literal(datatype: &str, value: Value) -> Read<Value> {
    let fits = match xsd_name(datatype) {
        Some("boolean") => value.is_boolean().then_some(()).ok_or("a boolean"),
        Some("dateTime") => return Ok(Value::String(moment(&value)?.to_string())),
        Some("date") => return Ok(Value::String(Date::from(moment(&value)?).to_string())),
        Some("decimal" | "double" | "float") => value.is_number().then_some(()).ok_or("a number"),
        Some(
            "integer" | "int" | "long" | "short" | "byte" | "nonNegativeInteger" | "positiveInteger"
            | "nonPositiveInteger" | "negativeInteger" | "unsignedInt" | "unsignedLong" | "unsignedShort"
            | "unsignedByte",
        ) => {
            let number = value.as_f64().is_some_and(|number| number.fract() == 0.0);
            number.then_some(()).ok_or("a whole number")
        }
        Some("string") => value.is_string().then_some(()).ok_or("a text"),
        _ if TypedLiteral::of_answer(&value).is_some() => return Ok(in_one_form(value)),
        _ => (!value.is_array() && !value.is_object()).then_some(()).ok_or("a literal"),
    };
    match (fits, &value) {
        (Ok(()), _) => Ok(value),
        (Err(what), Value::Number(number)) => Err(Misfit::new(format!("is {number} where {what} belongs"))),
        (Err(what), _) => Err(expected(what, &value)),
    }
}

// ---------------------------------------------------------------------------------------------
// Rust values
// ---------------------------------------------------------------------------------------------

/// A Rust type that a value of an answer is read into.
#[doc(hidden)]
pub trait FromAnswer: Sized + Send + 'static {
    #[doc(hidden)]
    fn from_answer(value: &Value) -> Result<Self, Misfit>;
}

impl FromAnswer for Value {
    fn from_answer(value: &Value) -> Read<Self> {
        Ok(value.clone())
    }
}

/// The text of a literal, whatever its datatype.
impl FromAnswer for String {
    fn from_answer(value: &Value) -> Read<Self> {
        if let Some(literal) = TypedLiteral::of_answer(value) {
            return Ok(literal.text().to_owned());
        }
        value.as_str().map(str::to_owned).ok_or_else(|| expected("a text", value))
    }
}

impl FromAnswer for bool {
    fn from_answer(value: &Value) -> Read<Self> {
        value.as_bool().ok_or_else(|| expected("a boolean", value))
    }
}

impl FromAnswer for f64 {
    fn from_answer(value: &Value) -> Read<Self> {
        value.as_f64().ok_or_else(|| expected("a number", value))
    }
}

impl FromAnswer for f32 {
    fn from_answer(value: &Value) -> Read<Self> {
        let number = f64::from_answer(value)? as f32;
        number
            .is_finite()
            .then_some(number)
            .ok_or_else(|| Misfit::new(format!("is {value}, which no `f32` can hold")))
    }
}

impl FromAnswer for u64 {
    fn from_answer(value: &Value) -> Read<Self> {
        let whole = value.as_u64().or_else(|| whole(value, 0).and_then(|number| number.try_into().ok()));
        whole.ok_or_else(|| Misfit::new(format!("is {value}, which no `u64` can hold")))
    }
}

macro_rules! whole_numbers {
    ($($type:ident)*) => {$(
        impl FromAnswer for $type {
            fn from_answer(value: &Value) -> Read<Self> {
                let number = whole(value, i64::MIN).and_then(|number| number.try_into().ok());
                number.ok_or_else(|| {
                    Misfit::new(format!("is {value}, which no `{}` can hold", stringify!($type)))
                })
            }
        }
    )*};
}
whole_numbers!(i32 i64 u32);

impl FromAnswer for DateTime {
    fn from_answer(value: &Value) -> Read<Self> {
        moment(value)
    }
}

impl FromAnswer for Date {
    fn from_answer(value: &Value) -> Read<Self> {
        moment(value).map(Date::from)
    }
}

impl FromAnswer for Iri {
    fn from_answer(value: &Value) -> Read<Self> {
        match value.get("id") {
            Some(Value::String(id)) => Ok(Iri::from(id.clone())),
            _ => Err(expected("a node", value)),
        }
    }
}

/// What a query answers for a computed value: `Option<T>`, as a value computed from nothing is
/// nothing. A count is there always.
#[doc(hidden)]
pub trait Outcome: 'static {
    /// The type in the row.
    type Answer: Send + 'static;
    #[doc(hidden)]
    fn read(value: Option<&Value>) -> Result<Self::Answer, Misfit>;
}

macro_rules! outcomes {
    ($($type:ty)*) => {$(
        impl Outcome for $type {
            type Answer = Option<$type>;
            fn read(value: Option<&Value>) -> Read<Option<$type>> {
                value.map(<$type>::from_answer).transpose()
            }
        }
    )*};
}
outcomes!(String bool i32 i64 u32 u64 f32 f64 DateTime Date Iri Value TypedLiteral);

/// A number of nodes or values, which a query answers as `u64`.
#[derive(Clone, Copy, Debug)]
pub enum Counted {}

impl Outcome for Counted {
    type Answer = u64;
    fn read(value: Option<&Value>) -> Read<u64> {
        value.map_or_else(|| Err(Misfit::new("is null where a count belongs")), u64::from_answer)
    }
}

impl<T: 'static> Row<T> {
    /// Reads a row that was checked.
    pub(crate) fn read(row: &Value, fields: &Reader<T>) -> Read<Self> {
        Ok(Row { id: Iri::from_answer(row)?, fields: fields(Checked { row, grouped: false, scope: None })? })
    }
}

// ---------------------------------------------------------------------------------------------
// The values of one field
// ---------------------------------------------------------------------------------------------

/// A row that was checked.
#[derive(Clone, Copy)]
pub(crate) struct Checked<'a> {
    pub row: &'a Value,
    /// The row of a group is flat, whatever the paths of its fields.
    pub grouped: bool,
    /// That of the closure that selected the fields.
    pub scope: Option<Scope>,
}

/// Reads the fields of one row.
pub(crate) type Reader<T> = Arc<dyn Fn(Checked) -> Read<T> + Send + Sync>;

/// The values of a field in one row, however deep they are.
pub(crate) fn values<'a>(checked: Checked<'a>, field: &RawField) -> Vec<&'a Value> {
    let mut found = vec![checked.row];
    let key = field.key();
    if !checked.grouped && !field.is_of_outer(checked.scope) {
        for property in field.segments().split_last().map_or(&[][..], |(_, before)| before) {
            found = found.into_iter().flat_map(|row| inside(row, property.label())).collect();
        }
    }
    let nodes_themselves = matches!(&field.item, Item::Sub(trail, _) if trail.path.is_empty());
    if nodes_themselves {
        return found;
    }
    found.into_iter().flat_map(|row| inside(row, &key)).collect()
}

pub(crate) fn inside<'a>(row: &'a Value, key: &str) -> Vec<&'a Value> {
    match row.get(key) {
        None | Some(Value::Null) => Vec::new(),
        Some(Value::Array(items)) => items.iter().collect(),
        Some(value) => vec![value],
    }
}

/// The value of a property that has exactly one.
pub(crate) fn exactly_one<T>(mut values: Vec<T>) -> Read<T> {
    match (values.pop(), values.is_empty()) {
        (Some(value), true) => Ok(value),
        (None, _) => Err(Misfit::new(
            "has no value, and its shape says that it always has one. A node that another store holds has only its \
             id here: read it there, or select the property with `.untyped()`, which gives `null`",
        )),
        (Some(_), false) => Err(several()),
    }
}

/// The value of a property that has at most one.
pub(crate) fn at_most_one<T>(mut values: Vec<T>) -> Read<Option<T>> {
    match values.len() {
        0 | 1 => Ok(values.pop()),
        _ => Err(several()),
    }
}

fn several() -> Misfit {
    Misfit::new("has several values, and its shape says that it has at most one")
}

// ---------------------------------------------------------------------------------------------
// Answers of writes and of reads below shapes
// ---------------------------------------------------------------------------------------------

/// What a write answers: a [`Row`] of what was stored, a [`DeleteResponse`], or `()`.
pub trait Written: Sized + Send + 'static {
    #[doc(hidden)]
    fn of_answer(answer: Value, shape: &'static ShapeMeta) -> Result<Self, Misfit>;
    #[doc(hidden)]
    fn reader(shape: &'static ShapeMeta) -> AnswerReader<Self> {
        Arc::new(move |answer| Self::of_answer(answer, shape))
    }
    #[doc(hidden)]
    fn check(answer: Value, shape: &'static ShapeMeta) -> Result<Value, Misfit> {
        checked_by(|answer| Self::of_answer(answer, shape), answer)
    }
}

/// What a create, an update or an upsert stored, as the store answered it.
///
/// [`read`](Self::read) gives typed values, as a select does. It is also the JSON of the answer,
/// where a date is a text: `made["name"]`.
///
/// ```
/// # use linked_core::{prelude::*, DateTime, ExecError};
/// # #[derive(Shape)]
/// # struct Person {
/// #     #[property(path = "https://example.org/name")] name: String,
/// #     #[property(path = "https://example.org/born")] born: Option<DateTime>,
/// # }
/// # async fn show(born: DateTime) -> Result<(), ExecError> {
/// let moa = Person::create(|p| (p.name().set("Moa"), p.born().set(born))).await?;
/// let (name, born): (String, Option<DateTime>) = moa.read(|p| (p.name(), p.born()))?;
/// # Ok(()) }
/// ```
pub struct Stored<S> {
    pub(crate) shape: &'static ShapeMeta,
    pub(crate) data: Value,
    kind: PhantomData<fn() -> S>,
}

impl<S> Stored<S> {
    /// The JSON itself.
    pub fn into_value(self) -> Value {
        self.data
    }
}

impl<S> Clone for Stored<S> {
    fn clone(&self) -> Self {
        Stored { shape: self.shape, data: self.data.clone(), kind: PhantomData }
    }
}

impl<S> fmt::Debug for Stored<S> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.data.fmt(f)
    }
}

impl<S> PartialEq for Stored<S> {
    fn eq(&self, other: &Self) -> bool {
        self.data == other.data
    }
}

impl<S> Deref for Stored<S> {
    type Target = Value;
    fn deref(&self) -> &Value {
        &self.data
    }
}

impl Written for () {
    fn of_answer(_: Value, _: &'static ShapeMeta) -> Read<Self> {
        Ok(())
    }
}

impl<S: 'static> Written for Row<Stored<S>> {
    fn of_answer(mut answer: Value, shape: &'static ShapeMeta) -> Read<Self> {
        dates_as_text(&mut answer)?;
        Ok(Row { id: Iri::from_answer(&answer)?, fields: Stored { shape, data: answer, kind: PhantomData } })
    }
}

/// A store writes a date as `{"__dt": …}`; an answer has its text.
fn dates_as_text(value: &mut Value) -> Read<()> {
    match value {
        Value::Object(object) if object.len() == 1 && object.contains_key("__dt") => {
            *value = Value::String(moment(value)?.to_string());
        }
        value if TypedLiteral::of_answer(value).is_some() => *value = in_one_form(value.take()),
        Value::Object(object) => {
            for (key, value) in object {
                dates_as_text(value).map_err(|misfit| misfit.inside(key))?;
            }
        }
        Value::Array(items) => {
            for (index, item) in items.iter_mut().enumerate() {
                dates_as_text(item).map_err(|misfit| misfit.inside(&format!("[{index}]")))?;
            }
        }
        _ => {}
    }
    Ok(())
}

/// An answer that `read` takes, with its dates as text.
pub(crate) fn checked_by<T>(read: impl Fn(Value) -> Read<T>, mut answer: Value) -> Read<Value> {
    read(answer.clone())?;
    dates_as_text(&mut answer)?;
    Ok(answer)
}

/// The value at a key of an object.
fn part<T: FromAnswer>(object: &Value, key: &str) -> Read<T> {
    T::from_answer(object.get(key).unwrap_or(&Value::Null)).map_err(|misfit| misfit.inside(key))
}

fn optional<T: FromAnswer>(object: &Value, key: &str) -> Read<Option<T>> {
    match object.get(key) {
        None | Some(Value::Null) => Ok(None),
        Some(_) => part(object, key).map(Some),
    }
}

/// The members of a list, each read as `T`.
pub(crate) fn list_of<T: FromAnswer>(answer: &Value) -> Read<Vec<T>> {
    let Value::Array(items) = answer else { return Err(expected("a list", answer)) };
    let read = |(index, item)| T::from_answer(item).map_err(|misfit| misfit.inside(&format!("[{index}]")));
    items.iter().enumerate().map(read).collect()
}

impl Written for DeleteResponse {
    fn of_answer(answer: Value, _: &'static ShapeMeta) -> Read<Self> {
        let deleted = list_of(answer.get("deleted").unwrap_or(&Value::Null));
        Ok(DeleteResponse {
            deleted: deleted.map_err(|misfit| misfit.inside("deleted"))?,
            count: part(&answer, "count")?,
        })
    }
}

impl Written for GraphResult {
    fn of_answer(answer: Value, _: &'static ShapeMeta) -> Read<Self> {
        Ok(GraphResult {
            graph: part::<String>(&answer, "graph")?.into(),
            changed: part(&answer, "changed")?,
            content_hash: optional(&answer, "contentHash")?,
            modified: optional(&answer, "modified")?,
        })
    }
}

impl FromAnswer for Triple {
    fn from_answer(value: &Value) -> Read<Self> {
        let object = value.get("object").unwrap_or(&Value::Null);
        let term = if object.get("id").is_some() {
            Iri::from_answer(object).map(Term::Node)
        } else {
            part(object, "value").and_then(|value| {
                Ok(Term::Literal {
                    value,
                    datatype: part(object, "datatype")?,
                    language: optional(object, "language")?,
                })
            })
        };
        Ok(Triple {
            subject: part(value, "subject")?,
            predicate: part(value, "predicate")?,
            object: term.map_err(|misfit| misfit.inside("object"))?,
            graph: optional(value, "graph")?,
        })
    }
}
