use std::marker::PhantomData;

use crate::ast::{Ast, Logic};
use crate::dataset::QueryKind;
use crate::depth::{too_deep, MAX_DEPTH};
use crate::encode::{self, Encoder};
use crate::error::Result;
use crate::expr::kind::{Any, Bool};
use crate::expr::{Condition, Expr};
use crate::fieldset::{FieldItems, FieldSet};
use crate::group::GroupedSelect;
use crate::handle::{context_problem, labels as labels_of, Count, Exists, ListProp, Node, One, Prop, Trail};
use crate::iri::{read_graphs, GraphNames, IdSource, NodeId, NodeIds};
use crate::json::Json;
use crate::meta::{PropertyMeta, ShapeMeta};
use crate::query::{impl_query, Transaction};
use crate::registry;
use crate::seal::Seal;
use crate::shape::{AsNode, Handle, Queries, Shape};

/// The direction of a sort.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Order {
    Ascending,
    Descending,
}

impl Order {
    pub fn as_str(self) -> &'static str {
        match self {
            Order::Ascending => "ASC",
            Order::Descending => "DESC",
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Fields
// ---------------------------------------------------------------------------------------------

/// One selected field, with the name it has in the result when it was given one.
#[derive(Clone, Debug)]
pub struct Field {
    pub(crate) item: Item,
    pub(crate) name: Option<String>,
}

#[derive(Clone, Debug)]
pub(crate) enum Item {
    Path(Trail),
    Count(Trail),
    Computed(Ast),
    Sub(Trail, Sub),
}

/// What is read of the nodes of a relation.
#[derive(Clone, Debug)]
pub(crate) struct Sub {
    pub shape: &'static ShapeMeta,
    pub fields: Option<Vec<Field>>,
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
    fn new(shape: &'static ShapeMeta, fields: Option<Vec<Field>>) -> Self {
        let depth = 1 + fields.iter().flatten().map(Field::depth).max().unwrap_or(0);
        Sub { shape, fields, limit: None, offset: None, order: Vec::new(), card: false, depth }
    }
}

impl Field {
    pub(crate) fn new(item: Item) -> Self {
        Field { item, name: None }
    }

    pub(crate) fn path(path: Vec<&'static PropertyMeta>) -> Self {
        // Which shape the end is read as shows only in a sub-select, and this is a plain path.
        Field::new(Item::Path(Trail { path, ..Trail::subject(crate::builtin::root()) }))
    }

    pub(crate) fn property(property: &'static PropertyMeta) -> Self {
        Field::path(vec![property])
    }

    pub(crate) fn sub(path: &'static PropertyMeta, shape: &'static ShapeMeta, fields: Vec<Field>) -> Self {
        let trail = Trail { path: vec![path], ..Trail::subject(shape) };
        Field::new(Item::Sub(trail, Sub::new(shape, Some(fields))))
    }

    fn depth(&self) -> usize {
        let filter = |trail: &Trail| trail.filter.as_ref().map_or(0, |filter| filter.condition.depth());
        match &self.item {
            Item::Path(trail) | Item::Count(trail) => filter(trail),
            Item::Computed(ast) => ast.depth(),
            Item::Sub(trail, sub) => sub.depth.max(filter(trail) + 1),
        }
    }

    /// What it reads, for a message.
    pub(crate) fn described(&self) -> String {
        match self.segments() {
            [] => "a computed value".to_owned(),
            path => format!("'{}'", crate::handle::labels(path)),
        }
    }

    /// The path of the field; empty for a computed one.
    pub(crate) fn segments(&self) -> &[&'static PropertyMeta] {
        match &self.item {
            Item::Path(trail) | Item::Count(trail) | Item::Sub(trail, _) => &trail.path,
            Item::Computed(_) => &[],
        }
    }
}

/// Something a select can read: a property, a node, a count, a computed value, a sub-select.
#[diagnostic::on_unimplemented(
    message = "`{Self}` cannot be selected",
    label = "expected a property, a node, a count, a computed value or a sub-select",
    note = "several fields go in a tuple: `|p| (p.name(), p.friends().name())`"
)]
pub trait Selectable: Sized {
    #[doc(hidden)]
    fn into_field(self, _: Seal) -> Field;

    /// Gives the field a name in the result: `p.name().named("title")`.
    fn named(self, name: impl Into<String>) -> Field {
        Field { name: Some(name.into()), ..self.into_field(Seal) }
    }
}

impl Selectable for Field {
    fn into_field(self, _: Seal) -> Field {
        self
    }
}

impl<K, C> Selectable for Prop<K, C> {
    fn into_field(self, _: Seal) -> Field {
        Field::new(Item::Path(self.trail))
    }
}

impl<T> Selectable for ListProp<T> {
    fn into_field(self, _: Seal) -> Field {
        Field::new(Item::Path(self.trail))
    }
}

impl<T: AsNode> Selectable for T {
    fn into_field(self, _: Seal) -> Field {
        Field::new(Item::Path(self.as_node().trail.clone()))
    }
}

impl Selectable for Count {
    fn into_field(self, _: Seal) -> Field {
        Field::new(Item::Count(self.trail))
    }
}

impl<K> Selectable for Expr<K> {
    fn into_field(self, _: Seal) -> Field {
        Field::new(Item::Computed(self.ast))
    }
}

impl<S> Selectable for SubSelect<S> {
    fn into_field(self, _: Seal) -> Field {
        Field::new(Item::Sub(self.trail, self.sub))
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
    #[doc(hidden)]
    fn into_fields(self, _: Seal) -> Vec<Field>;
}

impl<T: Selectable> Selection for T {
    fn into_fields(self, _: Seal) -> Vec<Field> {
        vec![self.into_field(Seal)]
    }
}

impl<T: Selectable> Selection for Option<T> {
    fn into_fields(self, _: Seal) -> Vec<Field> {
        self.map(|item| item.into_field(Seal)).into_iter().collect()
    }
}

impl<T: Selection> Selection for Vec<T> {
    fn into_fields(self, _: Seal) -> Vec<Field> {
        self.into_iter().flat_map(|item| item.into_fields(Seal)).collect()
    }
}

impl<T: Selection, const N: usize> Selection for [T; N] {
    fn into_fields(self, _: Seal) -> Vec<Field> {
        self.into_iter().flat_map(|item| item.into_fields(Seal)).collect()
    }
}

macro_rules! tuples {
    ($trait:ident $method:ident $item:ty; $(($($name:ident)*))*) => {$(
        impl<$($name: $trait),*> $trait for ($($name,)*) {
            #[allow(unused_mut, unused_variables)]
            fn $method(self, seal: $crate::seal::Seal) -> Vec<$item> {
                #[allow(non_snake_case)]
                let ($($name,)*) = self;
                let mut items = Vec::new();
                $(items.extend($name.$method(seal));)*
                items
            }
        }
    )*};
}
pub(crate) use tuples;

tuples!(Selection into_fields Field; ()(A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)
    (A B C D E F G H)(A B C D E F G H I)(A B C D E F G H I J)(A B C D E F G H I J K)(A B C D E F G H I J K L)
    (A B C D E F G H I J K L M)(A B C D E F G H I J K L M N)(A B C D E F G H I J K L M N O)
    (A B C D E F G H I J K L M N O P));

/// Named fields without the repetition: `fields! { title: p.name(), friends: p.friends().size() }`
/// is a list of `p.name().named("title")` and so on. A name that is no identifier is written as a
/// string: `"first name": p.name()`.
#[macro_export]
macro_rules! fields {
    (@name $name:ident) => { ::core::stringify!($name) };
    (@name $name:literal) => { $name };
    ($($name:tt : $field:expr),* $(,)?) => {
        ::std::vec::Vec::<$crate::Field>::from([
            $($crate::Selectable::named($field, $crate::fields!(@name $name))),*
        ])
    };
}

/// The fields read of the nodes of a relation, with an order and a page of their own.
#[must_use = "a sub-select does nothing until a query selects it"]
pub struct SubSelect<S> {
    trail: Trail,
    sub: Sub,
    shape: PhantomData<fn() -> S>,
}

impl<S> Clone for SubSelect<S> {
    fn clone(&self) -> Self {
        SubSelect { trail: self.trail.clone(), sub: self.sub.clone(), shape: PhantomData }
    }
}

impl<S> std::fmt::Debug for SubSelect<S> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "SubSelect({})", self.trail.labels())
    }
}

impl<S> SubSelect<S> {
    pub(crate) fn new(trail: Trail, fields: Option<Vec<Field>>) -> Self {
        let sub = Sub::new(trail.shape, fields.filter(|fields| !fields.is_empty()));
        SubSelect::of(trail, sub)
    }

    pub(crate) fn too_deep(trail: Trail) -> Self {
        SubSelect::new(trail.fail(sub_select_too_deep()), None)
    }

    fn of(trail: Trail, sub: Sub) -> Self {
        if sub.depth > MAX_DEPTH {
            return SubSelect::too_deep(trail);
        }
        SubSelect { trail, sub, shape: PhantomData }
    }

    pub(crate) fn card(trail: Trail, card: &impl Card) -> Self {
        match card.card(Seal) {
            Ok((shape, fields)) => SubSelect::of(trail, Sub { card: true, ..Sub::new(shape, Some(fields)) }),
            Err(problem) => SubSelect::new(trail.fail(problem), None),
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

impl<S: Shape> SubSelect<S> {
    /// Sorts the nodes, lowest first, by one property or by several in a tuple.
    pub fn order_by<T: Paths>(self, keys: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        self.sorted(keys, Order::Ascending)
    }

    /// Sorts the nodes, highest first.
    pub fn order_by_desc<T: Paths>(self, keys: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        self.sorted(keys, Order::Descending)
    }

    fn sorted<T: Paths>(mut self, keys: impl FnOnce(S::Fields<S, One>) -> T, order: Order) -> Self {
        let member = Handle::wrap(Node::new(Trail::subject(self.sub.shape)));
        let mut labels = Vec::new();
        for trail in keys(member).into_trails(Seal) {
            let trail = trail.unfiltered("a sort key of a sub-select");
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
    #[doc(hidden)]
    fn card(&self, _: Seal) -> Result<(&'static ShapeMeta, Vec<Field>), String>;
}

impl Card for FieldSet {
    fn card(&self, _: Seal) -> Result<(&'static ShapeMeta, Vec<Field>), String> {
        Ok((self.shape(), self.checked()?.to_vec()))
    }
}

impl<S> Card for Select<S> {
    fn card(&self, _: Seal) -> Result<(&'static ShapeMeta, Vec<Field>), String> {
        match self.data.problems.first() {
            Some(problem) => Err(problem.clone()),
            None => Ok((self.data.shape, self.data.fields.clone().unwrap_or_default())),
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Paths, sort keys, minus entries
// ---------------------------------------------------------------------------------------------

/// One path or several: a property or a node, or a tuple, an array or a `Vec` of them.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a path",
    label = "expected a property or a node, or a tuple of them"
)]
pub trait Paths {
    #[doc(hidden)]
    fn into_trails(self, _: Seal) -> Vec<Trail>;
}

/// What a query is sorted by: a path, a computed value, or a tuple of them.
#[diagnostic::on_unimplemented(
    message = "a query cannot be sorted by `{Self}`",
    label = "expected a property, a node or a computed value, or a tuple of them",
    note = "a select does not sort by a count; group it, or read the count and sort the result"
)]
pub trait SortKeys {
    #[doc(hidden)]
    fn into_keys(self, _: Seal) -> Vec<SortKey>;
}

/// What [`Select::minus`] leaves out: the nodes that meet a condition, or those that have all of
/// some paths.
#[diagnostic::on_unimplemented(
    message = "`minus` cannot leave out `{Self}`",
    label = "expected a condition, or a path or a tuple of paths"
)]
pub trait Exclusion {
    #[doc(hidden)]
    fn into_minus(self, _: Seal) -> Minus;
}

#[doc(hidden)]
#[derive(Clone, Debug)]
pub enum SortKey {
    Path(Trail),
    Computed(Ast),
}

#[doc(hidden)]
#[derive(Clone, Debug)]
pub enum Minus {
    Shape(&'static ShapeMeta),
    Condition(Ast),
    Paths(Vec<Trail>),
}

macro_rules! path_like {
    ($([$($generics:tt)*] $type:ty => |$value:ident| $trail:expr;)*) => {$(
        impl<$($generics)*> Paths for $type {
            fn into_trails(self, _: Seal) -> Vec<Trail> {
                let $value = self;
                vec![$trail]
            }
        }
        impl<$($generics)*> SortKeys for $type {
            fn into_keys(self, _: Seal) -> Vec<SortKey> {
                let $value = self;
                vec![SortKey::Path($trail)]
            }
        }
        impl<$($generics)*> Exclusion for $type {
            fn into_minus(self, _: Seal) -> Minus {
                let $value = self;
                Minus::Paths(vec![$trail])
            }
        }
    )*};
}
path_like! {
    [K, C] Prop<K, C> => |property| property.trail;
    [T] ListProp<T> => |property| property.trail;
    [T: AsNode] T => |node| node.as_node().trail.clone();
}

impl<K> SortKeys for Expr<K> {
    fn into_keys(self, _: Seal) -> Vec<SortKey> {
        vec![SortKey::Computed(self.ast)]
    }
}

macro_rules! exclusions {
    ($($type:ty),*) => {$(
        impl Exclusion for $type {
            fn into_minus(self, _: Seal) -> Minus {
                Minus::Condition(self.into_condition())
            }
        }
    )*};
}
exclusions!(Expr<Bool>, Expr<Any>, Exists);

macro_rules! lists {
    ($trait:ident $method:ident $item:ty) => {
        impl<T: $trait> $trait for Vec<T> {
            fn $method(self, seal: Seal) -> Vec<$item> {
                self.into_iter().flat_map(|item| item.$method(seal)).collect()
            }
        }
        impl<T: $trait, const N: usize> $trait for [T; N] {
            fn $method(self, seal: Seal) -> Vec<$item> {
                self.into_iter().flat_map(|item| item.$method(seal)).collect()
            }
        }
        tuples!($trait $method $item; (A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)(A B C D E F G H));
    };
}
lists!(Paths into_trails Trail);
lists!(SortKeys into_keys SortKey);

impl<T: Paths> Exclusion for Vec<T> {
    fn into_minus(self, _: Seal) -> Minus {
        Minus::Paths(self.into_trails(Seal))
    }
}
impl<T: Paths, const N: usize> Exclusion for [T; N] {
    fn into_minus(self, _: Seal) -> Minus {
        Minus::Paths(self.into_trails(Seal))
    }
}
macro_rules! exclusion_tuples {
    ($(($($name:ident)*))*) => {$(
        impl<$($name: Paths),*> Exclusion for ($($name,)*) {
            fn into_minus(self, _: Seal) -> Minus {
                Minus::Paths(self.into_trails(Seal))
            }
        }
    )*};
}
exclusion_tuples!((A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)(A B C D E F G H));

// ---------------------------------------------------------------------------------------------
// Select
// ---------------------------------------------------------------------------------------------

#[derive(Clone, Debug)]
pub(crate) enum Subject {
    Id(String),
    Context(String),
}

#[derive(Clone, Debug)]
pub(crate) struct SelectData {
    pub shape: &'static ShapeMeta,
    pub fields: Option<Vec<Field>>,
    pub preloads: Vec<Field>,
    pub filter: Option<Ast>,
    pub order: Vec<(SortKey, Order)>,
    pub limit: Option<u64>,
    pub offset: Option<u64>,
    pub subject: Option<Subject>,
    pub subjects: Vec<String>,
    pub one: bool,
    pub nobody: bool,
    pub minus: Vec<Minus>,
    pub graphs: Vec<String>,
    pub transaction: Transaction,
    pub problems: Vec<String>,
}

/// A query that reads nodes of a shape.
///
/// It starts with [`Person::select`](crate::Queries::select), `Person::query()` or
/// `Person::select_all()`. Every method gives a new query and none of them fails: a mistake comes
/// out of `to_json()`. Most methods replace what an earlier call set; `minus` and `preload` add.
#[must_use = "a query does nothing until it is sent"]
pub struct Select<S> {
    pub(crate) data: SelectData,
    kind: PhantomData<fn() -> S>,
}

impl<S> Clone for Select<S> {
    fn clone(&self) -> Self {
        Select { data: self.data.clone(), kind: PhantomData }
    }
}

impl<S> std::fmt::Debug for Select<S> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        encode::debug(f, "Select", self.write())
    }
}

impl<S> Select<S> {
    pub(crate) fn on(shape: &'static ShapeMeta) -> Self {
        let data = SelectData {
            shape,
            fields: None,
            preloads: Vec::new(),
            filter: None,
            order: Vec::new(),
            limit: None,
            offset: None,
            subject: None,
            subjects: Vec::new(),
            one: false,
            nobody: false,
            minus: Vec::new(),
            graphs: Vec::new(),
            transaction: Transaction::default(),
            problems: Vec::new(),
        };
        Select::of(data)
    }

    pub(crate) fn of(data: SelectData) -> Self {
        Select { data, kind: PhantomData }
    }

    fn write(&self) -> Result<Json> {
        encode::select(&self.data, None)
    }

    fn check<T>(&mut self, result: Result<T, String>) -> Option<T> {
        result.map_err(|problem| self.data.problems.push(problem)).ok()
    }

    /// Selects by name what a [`FieldSet`] holds, or properties given as strings, dots between the
    /// steps: `.select_fields(["name", "friends.name"])`.
    pub fn select_fields(mut self, items: impl FieldItems) -> Self {
        let fields = items.resolve(Seal, self.data.shape);
        if let Some(fields) = self.check(fields) {
            self.data.fields = Some(fields);
        }
        self
    }

    /// Selects every property of the shape.
    pub fn select_all(mut self) -> Self {
        self.data.fields = Some(self.data.shape.all_properties().into_iter().map(Field::property).collect());
        self
    }

    /// At most this many nodes.
    pub fn limit(mut self, count: u64) -> Self {
        self.data.limit = Some(count);
        self
    }

    /// Skips this many nodes.
    pub fn offset(mut self, count: u64) -> Self {
        self.data.offset = Some(count);
        self
    }

    /// The first node, as one result instead of a list.
    pub fn one(mut self) -> Self {
        self.data.one = true;
        self.data.limit = Some(1);
        self
    }

    /// Reads this node. `None` reads nobody: the query answers nothing, which is what a caller
    /// without a node wants.
    pub fn for_(mut self, node: impl Into<NodeId>) -> Self {
        self.data.subjects.clear();
        self.data.subject = None;
        self.data.one = true;
        match node.into().0 {
            IdSource::Nobody => self.data.nobody = true,
            // Core forgets an earlier nobody here, and for no other node.
            IdSource::Context { name, value: None } => {
                self.data.nobody = false;
                self.data.subject = Some(Subject::Context(name));
            }
            source => {
                let id = read_id(source);
                self.data.subject = self.check(id).map(Subject::Id);
            }
        }
        self
    }

    /// Reads these nodes: an array, a `Vec` or a tuple. An empty list, `()`, reads every node
    /// of the shape again, as `forAll()` does in core.
    pub fn for_all(mut self, nodes: impl NodeIds) -> Self {
        self.data.subjects.clear();
        self.data.subject = None;
        self.data.one = false;
        for node in nodes.into_ids(Seal) {
            let id = self.check(read_id(node.0));
            self.data.subjects.extend(id);
        }
        self
    }

    /// Reads from this graph, or from these graphs, instead of the shape's own.
    pub fn from(mut self, graphs: impl GraphNames) -> Self {
        let graphs = read_graphs(graphs);
        self.data.graphs = self.check(graphs).unwrap_or_default();
        self
    }

    /// Leaves out the nodes that also have the shape `T`.
    pub fn minus_shape<T: Shape>(mut self) -> Self {
        self.data.minus.push(Minus::Shape(T::shape()));
        self
    }

    /// Asks how many nodes the query finds. What it selects, its order and its page do not count.
    pub fn count(self) -> CountQuery {
        CountQuery { data: self.data }
    }

    /// Asks whether the query finds any node.
    pub fn exists(self) -> AskQuery {
        AskQuery { data: self.data, any_shape: false }
    }

    /// Groups the nodes by one or more of the selected fields, by name. Every other field has to
    /// be a count, a minimum or a maximum.
    ///
    /// ```
    /// # use linked_core::{expr, fields, prelude::*};
    /// # #[derive(Shape)]
    /// # struct Person { #[property(path = "https://example.org/hobby")] hobby: Option<String> }
    /// let query = Person::select(|p| fields! { hobby: p.hobby(), people: expr::count() })
    ///     .group_by(["hobby"])
    ///     .having("people", |n| n.gt(1))
    ///     .order_by_desc(["people"]);
    /// # query.to_json().unwrap();
    /// ```
    pub fn group_by<'a>(self, keys: impl IntoIterator<Item = &'a str>) -> GroupedSelect {
        GroupedSelect::new(self.data, keys.into_iter().map(str::to_owned).collect())
    }
}

/// What was asked before and one more condition.
pub(crate) fn narrow(known: Option<Ast>, condition: Ast) -> Ast {
    match known {
        Some(known) => known.join(Logic::And, condition),
        None => condition,
    }
}

/// The id of a node that a query is about. A string may use a prefix.
pub(crate) fn read_id(source: IdSource) -> Result<String, String> {
    match source {
        IdSource::Text(text) => crate::iri::expand(&text),
        source => read_data_id(source),
    }
}

/// The id of a node in the data of a mutation, where core expands no prefix.
pub(crate) fn read_data_id(source: IdSource) -> Result<String, String> {
    match source {
        IdSource::Text(text) => crate::iri::whole(text),
        IdSource::Exact(iri) if iri.is_empty() => Err("The id of a node cannot be empty.".to_owned()),
        IdSource::Exact(iri) => Ok(iri),
        IdSource::Context { value: Some(value), .. } => value,
        IdSource::Context { name, value: None } => Err(format!(
            "The context \"{name}\" has no value yet, and a list of nodes needs one: give it with_value()."
        )),
        IdSource::Nobody => Err("A list of nodes cannot hold None.".to_owned()),
    }
}

impl<S: Shape> Select<S> {
    fn node(&self) -> S::Fields<S, One> {
        Handle::wrap(Node::new(Trail::subject(self.data.shape)))
    }

    /// Selects these fields instead of any selected before.
    pub fn select<T: Selection>(mut self, fields: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        self.data.fields = Some(fields(self.node()).into_fields(Seal));
        self
    }

    /// Reads only the nodes that meet a condition. Each `where_` adds one: the nodes meet them all,
    /// as with `&` inside one condition.
    ///
    /// ```
    /// # use linked_core::prelude::*;
    /// # #[derive(Shape)]
    /// # struct Person {
    /// #     #[property(path = "https://example.org/name")] name: Option<String>,
    /// #     #[property(path = "https://example.org/hobby")] hobby: Option<String>,
    /// # }
    /// fn search(name: Option<&str>) -> linked_core::Select<Person> {
    ///     let query = Person::select_all().where_(|p| p.hobby().is_defined());
    ///     match name {
    ///         Some(name) => query.where_(|p| p.name().contains(name)),
    ///         None => query,
    ///     }
    /// }
    /// # search(Some("Moa")).to_json().unwrap();
    /// ```
    pub fn where_<T: Condition>(mut self, condition: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        let condition = condition(self.node()).into_condition();
        self.data.filter = Some(narrow(self.data.filter.take(), condition));
        self
    }

    /// Sorts, lowest first, by a property, a computed value, or several in a tuple.
    pub fn order_by<T: SortKeys>(self, keys: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        self.sorted(keys, Order::Ascending)
    }

    /// Sorts, highest first.
    pub fn order_by_desc<T: SortKeys>(self, keys: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        self.sorted(keys, Order::Descending)
    }

    fn sorted<T: SortKeys>(mut self, keys: impl FnOnce(S::Fields<S, One>) -> T, order: Order) -> Self {
        self.data.order = keys(self.node()).into_keys(Seal).into_iter().map(|key| (key, order)).collect();
        self
    }

    /// Leaves out the nodes that meet a condition, or that have a value for each of some paths:
    /// `.minus(|p| p.hobby().equals("Chess"))`, `.minus(|p| (p.hobby(), p.nick_names()))`.
    pub fn minus<T: Exclusion>(mut self, exclusion: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        self.data.minus.push(exclusion(self.node()).into_minus(Seal));
        self
    }

    /// Reads along what a component needs of a related node, after the selected fields.
    pub fn preload<T: AsNode>(
        mut self,
        relation: impl FnOnce(S::Fields<S, One>) -> T,
        card: &impl Card,
    ) -> Self {
        let trail = relation(self.node()).as_node().trail.clone().unfiltered("preload()");
        self.data.preloads.push(SubSelect::<S>::card(trail, card).into_field(Seal));
        self
    }
}

impl<S: Queries> Select<S> {
    /// A query that selects nothing yet; the same as `Person::query()`.
    pub fn new() -> Self {
        Select::on(S::shape())
    }
}

impl<S: Queries> Default for Select<S> {
    fn default() -> Self {
        Select::new()
    }
}

impl Select<crate::Dynamic> {
    /// A query on a [registered](crate::registry) shape that is only known by its IRI.
    pub fn from_iri(shape: &str) -> Self {
        match registry::require(shape) {
            Ok(shape) => Select::on(shape),
            Err(problem) => {
                let mut select = Select::on(crate::builtin::root());
                select.data.problems.push(problem);
                select
            }
        }
    }
}

impl_query!([S] Select<S>, QueryKind::Select);

impl SelectData {
    /// Whether the wire must say that `min` or `max` is used, and which.
    pub fn aggregates(&self) -> Vec<&'static str> {
        fn uses(fields: &[Field], name: &str) -> bool {
            fields.iter().any(|field| match &field.item {
                Item::Computed(ast) => ast.calls(&[name]),
                Item::Sub(_, sub) if !sub.card => {
                    sub.fields.as_ref().is_some_and(|fields| uses(fields, name))
                }
                _ => false,
            })
        }
        ["min", "max"]
            .into_iter()
            .filter(|name| {
                uses(self.fields.as_deref().unwrap_or_default(), name)
                    || self.filter.as_ref().is_some_and(|filter| filter.calls(&[name]))
            })
            .collect()
    }
}

/// How many nodes a query finds. Made by `Person::count()` or [`Select::count`].
#[derive(Clone)]
#[must_use = "a query does nothing until it is sent"]
pub struct CountQuery {
    data: SelectData,
}

/// Whether a query finds any node. Made by `Person::exists(id)` or [`Select::exists`].
#[derive(Clone)]
#[must_use = "a query does nothing until it is sent"]
pub struct AskQuery {
    data: SelectData,
    any_shape: bool,
}

macro_rules! answers {
    ($($type:ident)*) => {$(
        impl $type {
            /// Reads from this graph, or from these graphs, instead of the shape's own.
            pub fn from(mut self, graphs: impl GraphNames) -> Self {
                self.data = Select::<()>::of(self.data).from(graphs).data;
                self
            }
        }
        impl std::fmt::Debug for $type {
            fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                encode::debug(f, stringify!($type), self.write())
            }
        }

    )*};
}
answers!(CountQuery AskQuery);
impl_query!([] CountQuery, QueryKind::Count);
impl_query!([] AskQuery, QueryKind::Ask);

impl CountQuery {
    fn write(&self) -> Result<Json> {
        encode::answer(&self.data, "count", true)
    }
}

impl AskQuery {
    /// Asks about a node of any shape.
    pub(crate) fn any_shape(mut self) -> Self {
        self.any_shape = true;
        self
    }

    fn write(&self) -> Result<Json> {
        encode::answer(&self.data, "ask", !self.any_shape)
    }
}

impl SortKey {
    pub(crate) fn write(&self, order: Order, shape: &'static ShapeMeta, encoder: &mut Encoder) -> Json {
        match self {
            SortKey::Path(trail) => {
                if trail.context.is_some() {
                    encoder.problem(context_problem("a sort key"));
                }
                encoder.sort_path(trail, order, shape)
            }
            SortKey::Computed(ast) => {
                if ast.is_aggregate() {
                    encoder.problem(
                        "A select sorts by properties and computed values, not by an aggregate; \
                         only a grouped select sorts by those.",
                    );
                }
                Json::Object(vec![
                    ("value".to_owned(), encoder.computed(ast)),
                    ("direction".to_owned(), Json::string(order.as_str())),
                ])
            }
        }
    }
}
