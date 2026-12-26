//! What a query selects: the fields of a closure, and how their values are read from an answer.

use std::marker::PhantomData;
use std::sync::Arc;

use crate::answer::{values, Checked, FromAnswer, Misfit, Outcome, Read, Reader, Row};
use crate::ast::{Ast, Scope};
use crate::depth::{too_deep, MAX_DEPTH};
use crate::encode::is_literal;
use crate::expr::kind::Kind;
use crate::expr::Expr;
use crate::fieldset::FieldSet;
use crate::handle::{labels as labels_of, Cardinality, Count, ListProp, Many, Node, One, Prop, Trail};
use crate::iri::Iri;
use crate::meta::{PropertyMeta, ShapeMeta};
use crate::seal::Seal;
use crate::select::{Order, Paths, Select};
use crate::shape::{AsNode, Handle, Shape};
use crate::{Value, ValueType};

/// One selected field, and the name it has in the result when it was given one.
#[derive(Clone, Debug)]
#[doc(hidden)]
pub struct RawField {
    pub(crate) item: Item,
    /// That of the closure that selects it, or of several when sets of fields were merged. A path given
    /// by name needs none.
    pub(crate) scopes: Vec<Scope>,
    pub(crate) name: Option<String>,
}

#[derive(Clone, Debug)]
pub(crate) enum Item {
    Path(Trail),
    Count(Trail),
    Computed(Ast),
    Sub(Trail, Sub),
    /// A literal of a node around the one that is selected of.
    Outer(Trail),
}

/// What is read of the nodes of a relation.
#[derive(Clone, Debug)]
pub(crate) struct Sub {
    pub shape: &'static ShapeMeta,
    pub fields: Option<Vec<RawField>>,
    pub limit: Option<u64>,
    pub offset: Option<u64>,
    pub order: Vec<(String, Order)>,
    /// Whether the fields come from a card, whose aggregates the envelope does not tell.
    pub card: bool,
    /// How many levels the fields have.
    depth: usize,
}

pub(crate) fn sub_select_too_deep() -> String {
    too_deep("A sub-select", "read the inner nodes with a query of their own.")
}

impl Sub {
    fn new(shape: &'static ShapeMeta, fields: Option<Vec<RawField>>) -> Self {
        let depth = 1 + fields.iter().flatten().map(RawField::depth).max().unwrap_or(0);
        Sub { shape, fields, limit: None, offset: None, order: Vec::new(), card: false, depth }
    }

    /// Takes the fields of another selection of the same nodes too, when it reads the same of them.
    pub fn combine(&mut self, other: Sub, combine: impl FnOnce(Vec<RawField>) -> Vec<RawField>) -> bool {
        let same = (self.limit, self.offset, &self.order) == (other.limit, other.offset, &other.order);
        if same {
            let fields = combine(self.fields.take().into_iter().chain(other.fields).flatten().collect());
            self.fields = Some(fields);
            self.card |= other.card;
            self.depth = self.depth.max(other.depth);
        }
        same
    }
}

impl<R: 'static> Fields<R> {
    /// The fields as a closure with this scope gave them.
    pub(crate) fn said_by(self, scope: Scope) -> Self {
        let Fields { list, read } = self;
        Fields::new(list.into_iter().map(|field| field.said_by(scope)).collect(), move |checked| {
            read(Checked { scope: Some(scope), ..checked })
        })
    }
}

/// Whether a path starts at another node than the one with this scope.
fn is_outer(trail: &Trail, own: Scope) -> bool {
    trail.context.is_none() && ![own, Scope::INNERMOST].contains(&trail.scope)
}

impl RawField {
    pub(crate) fn new(item: Item) -> Self {
        RawField { item, scopes: Vec::new(), name: None }
    }

    /// Of an outer node only a value has a form on the wire.
    fn said_by(self, own: Scope) -> Self {
        if !self.scopes.is_empty() {
            return self;
        }
        let refused = |trail: Trail| {
            let what = match trail.labels() {
                path if path.is_empty() => "an outer node itself".to_owned(),
                path => format!("'{path}' of an outer node"),
            };
            trail.fail(format!(
                "A sub-select cannot have {what} as a field. Select it there, next to the sub-select; a property \
                 of an outer node with at most one literal and a computed value can be used here."
            ))
        };
        let item = match self.item {
            Item::Path(trail) if is_outer(&trail, own) => {
                let single = trail.path.iter().all(|property| !property.is_list() && property.is_single());
                match single
                    && trail.shared.is_none()
                    && trail.path.last().is_some_and(|property| is_literal(property))
                {
                    true => Item::Outer(trail.unfiltered("a property of an outer node")),
                    false => Item::Path(refused(trail)),
                }
            }
            Item::Count(trail) if is_outer(&trail, own) => Item::Count(refused(trail)),
            Item::Sub(trail, sub) if is_outer(&trail, own) => Item::Sub(refused(trail), sub),
            item => item,
        };
        RawField { item, scopes: vec![own], name: self.name }
    }

    /// Whether it reads a value of another node than the one its closure is about.
    pub(crate) fn is_of_outer(&self, own: Option<Scope>) -> bool {
        match (&self.item, own) {
            (Item::Outer(_), _) => true,
            (Item::Path(trail), Some(own)) => is_outer(trail, own),
            _ => false,
        }
    }

    /// The name it goes by in its row, when it has a path.
    pub(crate) fn first_label(&self) -> Option<&'static str> {
        match &self.item {
            Item::Outer(trail) => trail.path.last().map(|property| property.label()),
            _ => self.segments().first().map(|property| property.label()),
        }
    }

    pub(crate) fn path(path: Vec<&'static PropertyMeta>) -> Self {
        // Which shape the end is read as shows only in a sub-select, and this is a plain path.
        RawField::new(Item::Path(Trail::by_name(path)))
    }

    pub(crate) fn property(property: &'static PropertyMeta) -> Self {
        RawField::path(vec![property])
    }

    pub(crate) fn sub(path: &'static PropertyMeta, shape: &'static ShapeMeta, fields: Vec<RawField>) -> Self {
        let trail = Trail { path: vec![path], scope: Scope::INNERMOST, ..Trail::subject(shape) };
        RawField::new(Item::Sub(trail, Sub::new(shape, Some(fields))))
    }

    fn depth(&self) -> usize {
        let filter = |trail: &Trail| trail.filter.as_ref().map_or(0, |filter| filter.condition.depth());
        match &self.item {
            Item::Path(trail) | Item::Count(trail) | Item::Outer(trail) => filter(trail),
            Item::Computed(ast) => ast.depth(),
            Item::Sub(trail, sub) => sub.depth.max(filter(trail) + 1),
        }
    }

    /// What it reads, for a message.
    pub(crate) fn described(&self) -> String {
        match self.segments() {
            _ if matches!(self.item, Item::Outer(_)) => "a value of an outer node".to_owned(),
            [] => "a computed value".to_owned(),
            path => format!("'{}'", crate::handle::labels(path)),
        }
    }

    /// The path of the field; empty for a computed one.
    pub(crate) fn segments(&self) -> &[&'static PropertyMeta] {
        match &self.item {
            Item::Path(trail) | Item::Count(trail) | Item::Sub(trail, _) => &trail.path,
            Item::Computed(_) | Item::Outer(_) => &[],
        }
    }

    /// Whether the last step of the path has a filter.
    pub(crate) fn is_filtered(&self) -> bool {
        match &self.item {
            Item::Path(trail) => {
                trail.filter.as_ref().is_some_and(|filter| filter.index + 1 == trail.path.len())
            }
            _ => false,
        }
    }

    /// The key it has in its row. Of a name with dots core keeps the last part.
    pub(crate) fn key(&self) -> String {
        let label = match &self.item {
            Item::Outer(_) => self.first_label(),
            _ => self.segments().last().map(|property| property.label()),
        };
        let without = match (&self.item, label) {
            (_, Some(label)) => label,
            (Item::Computed(_), None) => "expr",
            (_, None) => "value",
        };
        let name = self.name.as_deref().unwrap_or(without);
        name.rsplit('.').next().unwrap_or(name).to_owned()
    }
}

type ValuesReader<A> = Arc<dyn Fn(Vec<&Value>) -> Read<A> + Send + Sync>;

/// One selected field with a name. Made by [`named`](Selectable::named); a query answers `A` for
/// it.
pub struct Field<A> {
    raw: RawField,
    /// Whether it answers a list.
    list: bool,
    read: ValuesReader<A>,
}

impl<A> Clone for Field<A> {
    fn clone(&self) -> Self {
        Field { raw: self.raw.clone(), list: self.list, read: self.read.clone() }
    }
}

impl<A> std::fmt::Debug for Field<A> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Field({})", self.raw.key())
    }
}

impl<A> Field<A> {
    fn new(item: Item, list: bool, read: impl Fn(Vec<&Value>) -> Read<A> + Send + Sync + 'static) -> Self {
        Field { raw: RawField::new(item), list, read: Arc::new(read) }
    }
}

fn gather<C: Cardinality, V: FromAnswer>(values: Vec<&Value>) -> Read<C::Of<V>> {
    C::gather(values.into_iter().map(V::from_answer).collect::<Read<_>>()?, Seal)
}

/// Something a select can read: a property, a node, a count, a computed value, a sub-select.
#[diagnostic::on_unimplemented(
    message = "`{Self}` cannot be selected",
    label = "expected a property, a node, a count, a computed value or a sub-select",
    note = "several fields go in a tuple: `|p| (p.name(), p.friends().name())`"
)]
pub trait Selectable: Sized {
    /// What a query answers for it.
    type Answer: Send + 'static;

    #[doc(hidden)]
    fn into_field(self, _: Seal) -> Field<Self::Answer>;

    /// Gives the field a name in the result: `p.name().named("title")`.
    fn named(self, name: impl Into<String>) -> Field<Self::Answer> {
        let mut field = self.into_field(Seal);
        field.raw.name = Some(name.into());
        field
    }

    /// The same field, answered as JSON. For fields that are chosen while the program runs, which
    /// otherwise have a type each: `if short { p.name().untyped() } else { p.score().untyped() }`.
    fn untyped(self) -> Field<Value> {
        let field = self.into_field(Seal);
        let list = field.list;
        let read = move |values: Vec<&Value>| match list {
            true => Ok(values.into_iter().cloned().collect()),
            false => Ok(values.first().copied().cloned().unwrap_or(Value::Null)),
        };
        Field { raw: field.raw, list, read: Arc::new(read) }
    }
}

impl<A: Send + 'static> Selectable for Field<A> {
    type Answer = A;
    fn into_field(self, _: Seal) -> Field<A> {
        self
    }
}

impl<K: Kind, C: Cardinality, V: FromAnswer> Selectable for Prop<K, C, V> {
    type Answer = C::Of<V>;
    fn into_field(self, _: Seal) -> Field<C::Of<V>> {
        let item = match self.trail.context {
            Some(_) => Item::Computed(self.trail.to_ast()),
            None => Item::Path(self.trail),
        };
        Field::new(item, C::LIST, gather::<C, V>)
    }
}

impl<T: ValueType> Selectable for ListProp<T> {
    type Answer = Vec<T::Value>;
    fn into_field(self, _: Seal) -> Field<Vec<T::Value>> {
        Field::new(Item::Path(self.trail), true, gather::<Many, T::Value>)
    }
}

impl<T: AsNode> Selectable for T
where
    T::Shape: Shape,
    T::Cardinality: Cardinality,
{
    type Answer = <T::Cardinality as Cardinality>::Of<<T::Shape as Shape>::Id>;
    fn into_field(self, _: Seal) -> Field<Self::Answer> {
        let trail = self.as_node().trail.clone();
        Field::new(Item::Path(trail), T::Cardinality::LIST, gather::<T::Cardinality, <T::Shape as Shape>::Id>)
    }
}

/// How many values there are. Behind a path of several nodes, the numbers of all of them added up.
impl Selectable for Count {
    type Answer = u64;
    fn into_field(self, _: Seal) -> Field<u64> {
        Field::new(Item::Count(self.trail), false, |values| values.into_iter().map(u64::from_answer).sum())
    }
}

impl<K: Kind, V: Outcome> Selectable for Expr<K, V> {
    type Answer = V::Answer;
    fn into_field(self, _: Seal) -> Field<V::Answer> {
        Field::new(Item::Computed(self.ast), false, |values| V::read(values.first().copied()))
    }
}

impl<S, R: Send + 'static, C: Cardinality> Selectable for SubSelect<S, R, C> {
    type Answer = C::Of<Row<R>>;
    fn into_field(self, _: Seal) -> Field<Self::Answer> {
        let read = self.read;
        Field::new(Item::Sub(self.trail, self.sub), C::LIST, move |rows| {
            let rows: Read<Vec<_>> = rows.into_iter().map(|row| Row::read(row, &read)).collect();
            C::gather(rows?, Seal)
        })
    }
}

/// Selected fields, and how a row is read into `R`.
#[doc(hidden)]
pub struct Fields<R> {
    pub(crate) list: Vec<RawField>,
    pub(crate) read: Reader<R>,
}

impl<R> Clone for Fields<R> {
    fn clone(&self) -> Self {
        Fields { list: self.list.clone(), read: self.read.clone() }
    }
}

impl<R> Fields<R> {
    pub(crate) fn new(
        list: Vec<RawField>,
        read: impl Fn(Checked) -> Read<R> + Send + Sync + 'static,
    ) -> Self {
        Fields { list, read: Arc::new(read) }
    }
}

impl Fields<Value> {
    /// Fields that the compiler does not know: a row is an object with their names.
    pub(crate) fn by_name(list: Vec<RawField>) -> Self {
        Fields::new(list, |checked| Ok(checked.row.clone()))
    }
}

impl Fields<()> {
    pub(crate) fn none() -> Self {
        Fields::new(Vec::new(), |_| Ok(()))
    }
}

impl<A: Send + 'static> Field<A> {
    fn alone(self) -> Fields<A> {
        let Field { raw, read, .. } = self;
        let list = vec![raw.clone()];
        let mut place: Vec<_> = raw.segments().iter().map(|property| property.label()).collect();
        place.pop();
        let key = raw.key();
        place.push(&key);
        let place = place.join(".");
        Fields::new(list, move |row| read(values(row, &raw)).map_err(|misfit| misfit.inside(&place)))
    }
}

/// Every property of a shape, read into the struct that the derive makes for them.
pub(crate) fn every_property<S: Shape>(shape: &'static ShapeMeta) -> Fields<S::Row> {
    let list = shape.all_properties().into_iter().map(RawField::property).collect();
    Fields::new(list, |checked| S::Row::read(checked.row))
}

/// What a query for every property of a shape answers for one node. `#[derive(Shape)]` makes one
/// for each shape: `PersonRow` for `Person`.
pub trait ShapeRow: Sized + Send + 'static {
    #[doc(hidden)]
    fn read(row: &Value) -> Result<Self, Misfit>;
}

/// What every node can have: the row of a shape without properties of its own.
#[derive(Clone, Debug, PartialEq)]
pub struct NodeRow {
    /// Its `rdfs:label`.
    pub label: Option<String>,
    /// Its classes.
    pub type_: Vec<Iri>,
}

impl ShapeRow for NodeRow {
    fn read(row: &Value) -> Read<Self> {
        Ok(NodeRow {
            label: crate::__private::property::<Option<String>>(row, "label")?,
            type_: crate::__private::property::<Vec<Iri>>(row, "type")?,
        })
    }
}

impl ShapeRow for Value {
    fn read(row: &Value) -> Read<Self> {
        Ok(row.clone())
    }
}

/// What the closure of a select returns: one field, a tuple, an array or a `Vec` of them. `None`
/// and `()` select nothing.
#[diagnostic::on_unimplemented(
    message = "`{Self}` cannot be selected",
    label = "expected a property, a node, a count, a computed value, a sub-select, or a tuple of those",
    note = "several fields go in a tuple: `|p| (p.name(), p.friends().name())`"
)]
pub trait Selection {
    /// What a query answers for one node: a value for a field, a tuple for a tuple.
    type Row: Send + 'static;
    #[doc(hidden)]
    fn into_fields(self, _: Seal) -> Fields<Self::Row>;
}

impl<T: Selectable> Selection for T {
    type Row = T::Answer;
    fn into_fields(self, _: Seal) -> Fields<T::Answer> {
        self.into_field(Seal).alone()
    }
}

impl<T: Selectable> Selection for Option<T> {
    type Row = Option<T::Answer>;
    fn into_fields(self, _: Seal) -> Fields<Self::Row> {
        match self {
            Some(field) => {
                let Fields { list, read } = field.into_fields(Seal);
                Fields::new(list, move |row| read(row).map(Some))
            }
            None => Fields::new(Vec::new(), |_| Ok(None)),
        }
    }
}

impl<T: Selection> Selection for Vec<T> {
    type Row = Vec<T::Row>;
    fn into_fields(self, _: Seal) -> Fields<Self::Row> {
        let (lists, reads): (Vec<_>, Vec<_>) = self
            .into_iter()
            .map(|item| {
                let Fields { list, read } = item.into_fields(Seal);
                (list, read)
            })
            .unzip();
        Fields::new(lists.concat(), move |row| reads.iter().map(|read| read(row)).collect())
    }
}

impl<T: Selection, const N: usize> Selection for [T; N] {
    type Row = [T::Row; N];
    fn into_fields(self, _: Seal) -> Fields<Self::Row> {
        let Fields { list, read } = Vec::from(self).into_fields(Seal);
        Fields::new(list, move |row| {
            let fields: Result<[T::Row; N], _> = read(row)?.try_into();
            fields.map_err(|_| Misfit::new("has another number of fields"))
        })
    }
}

macro_rules! selected_tuples {
    ($(($($name:ident)*))*) => {$(
        impl<$($name: Selection),*> Selection for ($($name,)*) {
            type Row = ($($name::Row,)*);
            #[allow(unused_mut, unused_variables, non_snake_case, clippy::unused_unit)]
            fn into_fields(self, _: Seal) -> Fields<Self::Row> {
                let ($($name,)*) = self;
                let mut list = Vec::new();
                $(
                    let $name = $name.into_fields(Seal);
                    list.extend($name.list);
                    let $name = $name.read;
                )*
                Fields::new(list, move |row| Ok(($($name(row)?,)*)))
            }
        }
    )*};
}
selected_tuples!(()(A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)(A B C D E F G H)
    (A B C D E F G H I)(A B C D E F G H I J)(A B C D E F G H I J K)(A B C D E F G H I J K L)
    (A B C D E F G H I J K L M)(A B C D E F G H I J K L M N)(A B C D E F G H I J K L M N O)
    (A B C D E F G H I J K L M N O P)(A B C D E F G H I J K L M N O P Q)(A B C D E F G H I J K L M N O P Q R)
    (A B C D E F G H I J K L M N O P Q R S)(A B C D E F G H I J K L M N O P Q R S T)
    (A B C D E F G H I J K L M N O P Q R S T U)(A B C D E F G H I J K L M N O P Q R S T U V)
    (A B C D E F G H I J K L M N O P Q R S T U V W)(A B C D E F G H I J K L M N O P Q R S T U V W X));

/// A tuple of fields whose row is put into a struct. Made by [`fields!`](crate::fields).
#[doc(hidden)]
#[derive(Clone, Debug)]
pub struct Structured<T, F> {
    fields: T,
    build: F,
}

#[doc(hidden)]
pub fn structured<T: Selection, O, F: Fn(T::Row) -> O>(fields: T, build: F) -> Structured<T, F> {
    Structured { fields, build }
}

impl<T: Selection, O: Send + 'static, F: Fn(T::Row) -> O + Send + Sync + 'static> Selection
    for Structured<T, F>
{
    type Row = O;
    fn into_fields(self, _: Seal) -> Fields<O> {
        let Fields { list, read } = self.fields.into_fields(Seal);
        let build = self.build;
        Fields::new(list, move |row| read(row).map(&build))
    }
}

/// Fields with names: `fields! { title: p.name(), friends: p.friends().size() }`.
///
/// It selects `p.name().named("title")` and so on, and a query answers a struct with these names:
///
/// ```
/// # use linked_core::prelude::*;
/// # #[derive(Shape)]
/// # struct Person { #[property(path = "https://example.org/name")] name: String }
/// # async fn show() -> Result<(), linked_core::ExecError> {
/// for person in Person::select(|p| fields! { title: p.name() }).await? {
///     println!("{}: {}", person.id, person.title);
/// }
/// # Ok(()) }
/// ```
///
/// A name that is no identifier goes in a tuple: `(p.name().named("first name"), p.hobby())`.
#[macro_export]
macro_rules! fields {
    ($($name:ident : $field:expr),* $(,)?) => {{
        #[allow(non_camel_case_types, non_snake_case)]
        #[derive(::core::clone::Clone, ::core::fmt::Debug, ::core::cmp::PartialEq)]
        pub struct Fields<$($name),*> {
            $(pub $name: $name),*
        }
        #[allow(non_snake_case)]
        let fields = $crate::__private::structured(
            ($($crate::Selectable::named($field, $crate::__private::label(::core::stringify!($name))),)*),
            |($($name,)*)| Fields { $($name),* },
        );
        fields
    }};
}

/// The fields read of the nodes of a relation, with an order and a page of their own.
///
/// A query answers a [`Row`] of `R` for each node: one, an `Option` or a `Vec`, as `C` says.
#[must_use = "a sub-select does nothing until a query selects it"]
pub struct SubSelect<S, R = (), C = Many> {
    trail: Trail,
    sub: Sub,
    read: Reader<R>,
    shape: PhantomData<fn() -> (S, C)>,
}

impl<S, R, C> Clone for SubSelect<S, R, C> {
    fn clone(&self) -> Self {
        SubSelect {
            trail: self.trail.clone(),
            sub: self.sub.clone(),
            read: self.read.clone(),
            shape: PhantomData,
        }
    }
}

impl<S, R, C> std::fmt::Debug for SubSelect<S, R, C> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "SubSelect({})", self.trail.labels())
    }
}

impl<S, R: 'static, C> SubSelect<S, R, C> {
    pub(crate) fn new(trail: Trail, fields: Fields<R>) -> Self {
        let list = Some(fields.list).filter(|fields| !fields.is_empty());
        let sub = Sub::new(trail.shape, list);
        SubSelect::of(trail, sub, fields.read)
    }

    pub(crate) fn failed(trail: Trail, problem: String) -> Self {
        let sub = Sub::new(trail.shape, None);
        // The query is refused, so nothing is ever read.
        let read = Arc::new(|_: Checked| Err(Misfit::new("belongs to a query that is not valid")));
        SubSelect { trail: trail.fail(problem), sub, read, shape: PhantomData }
    }

    fn of(trail: Trail, sub: Sub, read: Reader<R>) -> Self {
        if sub.depth > MAX_DEPTH {
            return SubSelect::failed(trail, sub_select_too_deep());
        }
        SubSelect { trail, sub, read, shape: PhantomData }
    }

    pub(crate) fn card(trail: Trail, card: &impl Card<Row = R>) -> Self {
        match card.card(Seal) {
            Ok((shape, Fields { list, read })) => {
                SubSelect::of(trail, Sub { card: true, ..Sub::new(shape, Some(list)) }, read)
            }
            Err(problem) => SubSelect::failed(trail, problem),
        }
    }

    /// At most this many nodes per relation.
    pub fn limit(mut self, count: u64) -> Self {
        self.sub.limit = Some(count);
        self
    }

    /// Skips this many nodes.
    pub fn offset(mut self, count: u64) -> Self {
        self.sub.offset = Some(count);
        self
    }
}

impl<S: Shape, R, C> SubSelect<S, R, C> {
    /// Sorts the nodes, lowest first, by one property or by several in a tuple.
    pub fn order_by<T: Paths>(self, keys: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        self.sorted(keys, Order::Ascending)
    }

    /// Sorts the nodes, highest first.
    pub fn order_by_desc<T: Paths>(self, keys: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        self.sorted(keys, Order::Descending)
    }

    fn sorted<T: Paths>(mut self, keys: impl FnOnce(S::Fields<S, One>) -> T, order: Order) -> Self {
        let member = Trail::subject(self.sub.shape);
        let own = member.scope;
        let member = Handle::wrap(Node::new(member));
        let mut labels = Vec::new();
        for trail in keys(member).into_trails(Seal) {
            let mut trail = trail.unfiltered("a sort key of a sub-select");
            if trail.scope != own {
                trail = trail.fail(
                    "A sub-select is sorted by properties of its nodes, not by those of an outer node.",
                );
            }
            match (trail.problem, &trail.path[..]) {
                (Some(problem), _) => self.trail = self.trail.fail(problem),
                (None, [property]) => labels.push((property.label.clone(), order)),
                (None, path) => {
                    self.trail = self.trail.fail(format!(
                        "A sub-select is sorted by properties of its nodes themselves, not by {}.",
                        if path.is_empty() {
                            "the node".to_owned()
                        } else {
                            format!("'{}'", labels_of(path))
                        }
                    ));
                }
            }
        }
        self.sub.order = labels;
        self
    }
}

/// Something whose fields another query can preload: a [`FieldSet`] or a [`Select`].
pub trait Card {
    /// What a query answers for one node.
    type Row: Send + 'static;
    #[doc(hidden)]
    fn card(&self, _: Seal) -> Result<(&'static ShapeMeta, Fields<Self::Row>), String>;
}

impl<R: Send + 'static> Card for FieldSet<R> {
    type Row = R;
    fn card(&self, _: Seal) -> Result<(&'static ShapeMeta, Fields<R>), String> {
        Ok((self.shape(), self.checked()?.clone()))
    }
}

impl<S, R: Send + 'static, C> Card for Select<S, R, C> {
    type Row = R;
    fn card(&self, _: Seal) -> Result<(&'static ShapeMeta, Fields<R>), String> {
        match self.data.problems.first() {
            Some(problem) => Err(problem.clone()),
            None => {
                let list = self.data.fields.clone().unwrap_or_default();
                Ok((self.data.shape, Fields { list, read: self.read.clone() }))
            }
        }
    }
}
