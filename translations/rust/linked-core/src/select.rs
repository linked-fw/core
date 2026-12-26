use std::marker::PhantomData;
use std::sync::Arc;

use crate::answer::{AnswerReader, Checked, FromAnswer, Layout, Misfit, Read, Reader, Row, Stored};
use crate::ast::{Ast, Logic, Scope};
use crate::dataset::{QueryKind, Request};
use crate::encode::{self, Encoder};
use crate::error::{Result, NO_VALUE_YET};
use crate::expr::kind::{Any, Bool, Kind};
use crate::expr::{Condition, Expr};
use crate::fieldset::FieldItems;
use crate::group::GroupedSelect;
use crate::handle::{context_problem, Cardinality, Exists, ListProp, Many, Node, One, Optional, Prop, Trail};
use crate::iri::{read_graphs, GraphNames, IdSource, NodeId, NodeIds};
use crate::json::Json;
use crate::meta::ShapeMeta;
use crate::query::{impl_query, TransactionId};
use crate::registry::RuntimeShape;
use crate::seal::Seal;
use crate::selection::{every_property, Card, Fields, Item, RawField, Selection, SubSelect};
use crate::shape::{AsNode, Handle, Queries, Shape};
use serde_json::Value;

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
    [K: Kind, C, V] Prop<K, C, V> => |property| property.trail;
    [T] ListProp<T> => |property| property.trail;
    [T: AsNode] T => |node| node.as_node().trail.clone();
}

impl<K: Kind, V> SortKeys for Expr<K, V> {
    fn into_keys(self, _: Seal) -> Vec<SortKey> {
        vec![SortKey::Computed(self.ast)]
    }
}

macro_rules! exclusions {
    ($([$($generics:tt)*] $type:ty),*) => {$(
        impl<$($generics)*> Exclusion for $type {
            fn into_minus(self, _: Seal) -> Minus {
                Minus::Condition(self.into_condition())
            }
        }
    )*};
}
exclusions!([V] Expr<Bool, V>, [V] Expr<Any, V>, [] Exists);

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
    /// That of the closures that speak of the nodes.
    pub scope: Scope,
    pub fields: Option<Vec<RawField>>,
    pub preloads: Vec<RawField>,
    pub filter: Option<Ast>,
    pub order: Vec<(SortKey, Order)>,
    pub limit: Option<u64>,
    pub offset: Option<u64>,
    pub subject: Option<Subject>,
    /// The nodes that the query is about when it names several; none of them is nobody.
    pub subjects: Option<Vec<String>>,
    pub one: bool,
    pub nobody: bool,
    pub minus: Vec<Minus>,
    pub graphs: Vec<String>,
    pub transaction: TransactionId,
    pub problems: Vec<String>,
}

/// A query that reads nodes of a shape.
///
/// It starts with [`Person::select`](crate::Queries::select), `Person::query()` or
/// `Person::select_all()`. Every method gives a new query and none of them fails: a mistake comes
/// out of `to_json()` or of sending it. Most methods replace what an earlier call set; `minus`,
/// `where_` and `preload` add.
///
/// It answers a [`Row`] of `R` for each node: a `Vec` of them, or an `Option` after
/// [`one`](Self::one) and [`for_`](Self::for_).
#[must_use = "a query does nothing until it is sent"]
pub struct Select<S, R = (), C = Many> {
    pub(crate) data: SelectData,
    pub(crate) read: Reader<R>,
    kind: PhantomData<fn() -> (S, C)>,
}

impl<S, R, C> Clone for Select<S, R, C> {
    fn clone(&self) -> Self {
        Select { data: self.data.clone(), read: self.read.clone(), kind: PhantomData }
    }
}

impl<S, R, C> std::fmt::Debug for Select<S, R, C> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        encode::debug(f, "Select", self.write())
    }
}

impl<S> Select<S> {
    pub(crate) fn on(shape: &'static ShapeMeta) -> Self {
        let data = SelectData {
            shape,
            scope: Scope::next(),
            fields: None,
            preloads: Vec::new(),
            filter: None,
            order: Vec::new(),
            limit: None,
            offset: None,
            subject: None,
            subjects: None,
            one: false,
            nobody: false,
            minus: Vec::new(),
            graphs: Vec::new(),
            transaction: TransactionId::default(),
            problems: Vec::new(),
        };
        Select { data, read: Fields::none().read, kind: PhantomData }
    }
}

impl<S, R, C> Select<S, R, C> {
    /// The same query, answered in another way.
    fn answering<T, D>(self, read: Reader<T>) -> Select<S, T, D> {
        Select { data: self.data, read, kind: PhantomData }
    }

    fn selecting<T>(mut self, fields: Fields<T>) -> Select<S, T, C> {
        self.data.fields = Some(fields.list);
        self.answering(fields.read)
    }

    fn write(&self) -> Result<Json> {
        encode::select(&self.data, None)
    }

    fn check<T>(&mut self, result: Result<T, String>) -> Option<T> {
        result.map_err(|problem| self.data.problems.push(problem)).ok()
    }

    /// Selects by name what a [`FieldSet`](crate::FieldSet) holds, or properties given as strings, dots between the
    /// steps: `.select_fields(["name", "friends.name"])`.
    ///
    /// For names, a row is an object with the answers as JSON.
    pub fn select_fields<T: FieldItems>(mut self, items: T) -> Select<S, T::Row, C> {
        match items.resolve(Seal, self.data.shape) {
            Ok(fields) => self.selecting(fields),
            Err(problem) => {
                self.data.problems.push(problem);
                let unread = |_: Checked| Err(Misfit::new("belongs to a query that is not valid"));
                self.answering(Arc::new(unread))
            }
        }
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
    pub fn one(mut self) -> Select<S, R, Optional> {
        self.data.one = true;
        self.data.limit = Some(1);
        let read = self.read.clone();
        self.answering(read)
    }

    /// Reads this node. `None` reads nobody: the query answers nothing, which is what a caller
    /// without a node wants.
    pub fn for_(mut self, node: impl Into<NodeId>) -> Select<S, R, Optional> {
        self.data.about_everyone();
        self.data.one = true;
        match node.into().0 {
            IdSource::Nobody => self.data.nobody = true,
            IdSource::Context { name, value: None } => self.data.subject = Some(Subject::Context(name)),
            source => {
                let id = read_id(source);
                self.data.subject = self.check(id).map(Subject::Id);
            }
        }
        let read = self.read.clone();
        self.answering(read)
    }

    /// Reads these nodes: an array, a `Vec` or a tuple. An empty list reads nobody: the query is not
    /// sent and answers an empty list. For every node of the shape see [`all`](Self::all).
    pub fn for_all(mut self, nodes: impl NodeIds) -> Select<S, R, Many> {
        self.data.about_everyone();
        let ids = nodes.into_ids(Seal).into_iter();
        self.data.subjects = Some(ids.filter_map(|node| self.check(read_id(node.0))).collect());
        let read = self.read.clone();
        self.answering(read)
    }

    /// Reads every node of the shape, as a query does from the start: it takes back what
    /// [`for_`](Self::for_), [`for_all`](Self::for_all) and [`one`](Self::one) said of the nodes.
    pub fn all(mut self) -> Select<S, R, Many> {
        self.data.about_everyone();
        let read = self.read.clone();
        self.answering(read)
    }

    /// Reads from this graph, or from these graphs, instead of the shape's own.
    pub fn from(mut self, graphs: impl GraphNames) -> Self {
        self.data.read_from(graphs);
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
    pub fn group_by<'a>(self, keys: impl IntoIterator<Item = &'a str>) -> GroupedSelect<R> {
        GroupedSelect::new(self.data, self.read, keys.into_iter().map(str::to_owned).collect())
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

/// The id of a node in the data of a mutation.
pub(crate) fn read_data_id(source: IdSource) -> Result<String, String> {
    match source {
        IdSource::Text(text) => crate::iri::whole(text),
        IdSource::Exact(iri) if iri.is_empty() => Err("The id of a node cannot be empty.".to_owned()),
        IdSource::Exact(iri) => Ok(crate::iri::exact(iri)),
        IdSource::Context { value: Some(value), .. } => value,
        IdSource::Context { name, value: None } => Err(format!("The context \"{name}\" {NO_VALUE_YET}")),
        IdSource::Nobody => Err("A list of nodes cannot hold None.".to_owned()),
    }
}

impl<S: Shape, R, C> Select<S, R, C> {
    fn node(&self) -> S::Fields<S, One> {
        Handle::wrap(Node::new(Trail::of(self.data.scope, self.data.shape)))
    }

    /// Selects these fields instead of any selected before.
    pub fn select<T: Selection>(self, fields: impl FnOnce(S::Fields<S, One>) -> T) -> Select<S, T::Row, C> {
        let fields = fields(self.node()).into_fields(Seal).said_by(self.data.scope);
        self.selecting(fields)
    }

    /// Selects every property of the shape. A row is the struct that the derive makes for it:
    /// `PersonRow` for `Person`.
    pub fn select_all(self) -> Select<S, S::Row, C> {
        let shape = self.data.shape;
        self.selecting(every_property::<S>(shape))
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
    /// fn search(name: Option<&str>) -> linked_core::Select<Person, PersonRow> {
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

    /// Reads along what a component needs of a related node, after the selected fields. Call it
    /// last: a row is then the pair of what was selected before and the answer for the component.
    pub fn preload<T: AsNode, K: Card>(
        mut self,
        relation: impl FnOnce(S::Fields<S, One>) -> T,
        card: &K,
    ) -> Select<S, (R, <T::Cardinality as Cardinality>::Of<Row<K::Row>>), C>
    where
        R: 'static,
        T::Cardinality: Cardinality,
    {
        let trail = relation(self.node()).as_node().trail.clone();
        let card = SubSelect::<S, K::Row, T::Cardinality>::card(trail, card).into_fields(Seal);
        self.data.preloads.extend(card.list);
        let read = self.read.clone();
        self.answering(Arc::new(move |row: Checked| Ok((read(row)?, (card.read)(row)?))))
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
    /// A query on a shape that is only [known at run time](crate::dynamic).
    pub fn from_shape(shape: impl RuntimeShape) -> Self {
        match shape.runtime_shape(Seal, None) {
            Ok(shape) => Select::on(shape),
            Err(problem) => {
                let mut select = Select::on(crate::builtin::root());
                select.data.problems.push(problem);
                select
            }
        }
    }
}

impl<S, R: Send + 'static, C: Cardinality> Select<S, R, C> {
    fn to_request(&self) -> Result<Request> {
        let nothing = if self.data.one { Value::Null } else { Value::Array(Vec::new()) };
        Ok(Request::new(QueryKind::Select, self.write()?)
            .about(self.data.shape)
            .unreadable(encode::shared_key(self.data.fields.iter().flatten(), self.data.shape))
            .answered_if(self.data.has_nobody(), nothing))
    }

    fn checked(&self, answer: Value) -> Result<Value, Misfit> {
        self.data.layout().check(answer, C::LIST)
    }

    fn answer_reader(&self) -> AnswerReader<C::Of<Row<R>>> {
        let layout = self.data.layout();
        let read = self.read.clone();
        Arc::new(move |answer| {
            let rows = match C::LIST {
                true => layout.check_all(answer)?,
                false => layout.check_one(answer)?.into_iter().collect(),
            };
            let rows: Read<Vec<_>> = rows
                .iter()
                .enumerate()
                .map(|(index, row)| {
                    Row::read(row, &read).map_err(|misfit| match C::LIST {
                        true => misfit.inside(&format!("[{index}]")),
                        false => misfit,
                    })
                })
                .collect();
            C::gather(rows?, Seal)
        })
    }
}
impl_query!([S, R: Send + 'static, C: Cardinality] Select<S, R, C>, QueryKind::Select, C::Of<Row<R>>, in transactions);

impl<S: Shape> Stored<S> {
    /// Typed values of what was stored, written as in a select. It has only what the write named: a
    /// property that the shape always has, and that was not written, is an error.
    pub fn read<T: Selection>(
        &self,
        fields: impl FnOnce(S::Fields<S, One>) -> T,
    ) -> Result<T::Row, crate::ExecError> {
        let select = Select::<S>::on(self.shape).select(fields).one();
        select.write().map_err(crate::ExecError::Query)?;
        let row = select.answer_reader()(self.data.clone()).map_err(crate::ExecError::Answer)?;
        let missing = || crate::ExecError::Answer(Misfit::new("is null where a node belongs"));
        row.map(|row| row.fields).ok_or_else(missing)
    }
}

impl SelectData {
    pub fn read_from(&mut self, graphs: impl GraphNames) {
        match read_graphs(graphs) {
            Ok(graphs) => self.graphs = graphs,
            Err(problem) => {
                self.graphs.clear();
                self.problems.push(problem);
            }
        }
    }

    fn about_everyone(&mut self) {
        self.subjects = None;
        self.subject = None;
        self.nobody = false;
        self.one = false;
    }

    /// Whether the query names no node at all, as one of `None` or of an empty list.
    pub fn is_of_nobody(&self) -> bool {
        self.nobody || self.subjects.as_ref().is_some_and(Vec::is_empty)
    }

    pub fn layout(&self) -> Layout {
        Layout::rows(self.fields.iter().flatten().chain(&self.preloads))
    }

    /// Whether the query is about nobody, or about a context that has no node yet: core answers
    /// those itself.
    pub fn has_nobody(&self) -> bool {
        self.is_of_nobody() || matches!(self.subject, Some(Subject::Context(_)))
    }

    /// The name of a node that several paths end at.
    pub fn shared_name(&self) -> Option<&str> {
        fn first(fields: &[RawField]) -> Option<&str> {
            fields.iter().find_map(|field| match &field.item {
                Item::Path(trail) => trail.shared.as_deref(),
                Item::Sub(trail, sub) => trail.shared.as_deref().or_else(|| first(sub.fields.as_deref()?)),
                _ => None,
            })
        }
        first(self.fields.as_deref().unwrap_or_default()).or_else(|| first(&self.preloads))
    }

    /// Whether the wire must say that `min` or `max` is used, and which.
    pub fn aggregates(&self) -> Vec<&'static str> {
        fn uses(fields: &[RawField], name: &str) -> bool {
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
                self.data.read_from(graphs);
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

impl CountQuery {
    fn to_request(&self) -> Result<Request> {
        Ok(Request::new(QueryKind::Count, self.write()?)
            .about(self.data.shape)
            .answered_if(self.data.has_nobody(), 0))
    }

    fn checked(&self, answer: Value) -> Result<Value, Misfit> {
        u64::from_answer(&answer).map(Value::from)
    }

    fn answer_reader(&self) -> AnswerReader<u64> {
        Arc::new(|answer| u64::from_answer(&answer))
    }
}
impl_query!([] CountQuery, QueryKind::Count, u64, in transactions);

impl AskQuery {
    fn to_request(&self) -> Result<Request> {
        let request = Request::new(QueryKind::Ask, self.write()?).answered_if(self.data.has_nobody(), false);
        if self.any_shape {
            return Ok(request);
        }
        let shape = self.data.shape;
        let first = SelectData {
            fields: None,
            preloads: Vec::new(),
            order: Vec::new(),
            limit: Some(1),
            offset: None,
            one: self.data.subject.is_some(),
            ..self.data.clone()
        };
        let existence = Request::new(QueryKind::Select, encode::select(&first, None)?).about(shape);
        Ok(request.about(shape).or_by(existence))
    }

    fn checked(&self, answer: Value) -> Result<Value, Misfit> {
        bool::from_answer(&answer).map(Value::from)
    }

    fn answer_reader(&self) -> AnswerReader<bool> {
        Arc::new(|answer| bool::from_answer(&answer))
    }
}
impl_query!([] AskQuery, QueryKind::Ask, bool, in transactions);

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
    pub(crate) fn write(&self, order: Order, encoder: &mut Encoder) -> Json {
        match self {
            SortKey::Path(trail) => {
                if trail.context.is_some() {
                    encoder.problem(context_problem("a sort key"));
                }
                encoder.sort_path(trail, order)
            }
            SortKey::Computed(ast) => {
                if ast.is_aggregate() {
                    encoder.problem(
                        "A select sorts by properties and computed values, not by an aggregate; \
                         only a grouped select sorts by those.",
                    );
                }
                Json::Object(vec![
                    ("value".to_owned(), encoder.value(ast)),
                    ("direction".to_owned(), Json::string(order.as_str())),
                ])
            }
        }
    }
}
