//! Creating, changing and deleting nodes.

use std::collections::BTreeSet;
use std::marker::PhantomData;

use crate::answer::{AnswerReader, Stored, Written};
use crate::ast::{Ast, Scope};
use crate::builtin::{self, Anything, Resource};
use crate::dataset::{QueryKind, Request};
use crate::date::{Date, DateTime};
use crate::depth::{one_deeper, too_deep, MAX_DEPTH};
use crate::dynamic::Dynamic;
use crate::encode::{self, Encoder};
use crate::error::{Error, ErrorKind, Result};
use crate::expr::kind::Kind;
use crate::expr::{Assignable, Condition, Expr, Operand};
use crate::field_type::ValueType;
use crate::handle::{Cardinality, Context, ListProp, Many, Node, One, Prop, Single, Trail};
use crate::iri::{iri, IdSource, Iri, NodeId, NodeIds};
use crate::json::{Json, Object};
use crate::literal::TypedLiteral;
use crate::meta::{PropertyMeta, ShapeMeta};
use crate::query::{impl_query, TransactionId};
use crate::registry::RuntimeShape;
use crate::seal::Seal;
use crate::select::{narrow, read_data_id, read_id};
use crate::shape::{Handle, Queries, Shape};
use crate::validate::{self, Mode};
use crate::{Misfit, Row, Value};

// ---------------------------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------------------------

/// What one property can be given.
#[doc(hidden)]
#[derive(Clone, Debug)]
pub enum Data {
    /// A literal, a node, a context or an expression.
    Value(Ast),
    Node(NodeData),
    List(Vec<Data>),
}

impl Data {
    /// How many levels it has.
    fn depth(&self) -> usize {
        match self {
            Data::Value(ast) => ast.depth(),
            Data::Node(node) => node.depth,
            Data::List(items) => items.iter().map(Data::depth).max().unwrap_or(0),
        }
    }
}

/// The slot of a property that holds literals of the [kind](crate::expr::kind) `K`.
#[derive(Clone, Copy, Debug)]
pub struct Literals<K>(PhantomData<fn() -> K>);

/// The slot of a property that points to nodes of the shape `S`.
#[derive(Clone, Copy, Debug)]
pub struct Nodes<S>(PhantomData<fn() -> S>);

/// A value to store in a relation: an [`Iri`], a [`Row`] that a query found or a create gave, a [`Context`], or a new node described with
/// `Person::node(…)`.
#[diagnostic::on_unimplemented(
    message = "`{Self}` cannot be stored in a relation",
    label = "expected a node",
    note = "name a node with `iri(\"https://…\")`, or describe a new one with `Person::node(|p| …)`"
)]
pub trait NodeValue<S> {
    #[doc(hidden)]
    fn into_data(self) -> Data;
}

impl<S> NodeValue<S> for Iri {
    fn into_data(self) -> Data {
        Data::Value(Ast::Node(self.into()))
    }
}
impl<S> NodeValue<S> for &Iri {
    fn into_data(self) -> Data {
        Data::Value(Ast::Node(self.into()))
    }
}
impl<S, T> NodeValue<S> for Row<T> {
    fn into_data(self) -> Data {
        NodeValue::<S>::into_data(self.id)
    }
}
impl<S, T> NodeValue<S> for &Row<T> {
    fn into_data(self) -> Data {
        NodeValue::<S>::into_data(&self.id)
    }
}
impl<S, T: Shape> NodeValue<S> for Context<T> {
    fn into_data(self) -> Data {
        Data::Value(self.marker())
    }
}
impl<S, T: Shape> NodeValue<S> for &Context<T> {
    fn into_data(self) -> Data {
        Data::Value(self.marker())
    }
}
impl<S> NodeValue<S> for NodeData {
    fn into_data(self) -> Data {
        Data::Node(self)
    }
}

/// `Slot` is the slot of a property; this is one value that fits it.
pub trait Storable<Slot> {
    #[doc(hidden)]
    fn into_data(self) -> Data;
}

impl<K, T: Assignable<K>> Storable<Literals<K>> for T {
    fn into_data(self) -> Data {
        Data::Value(self.into_ast())
    }
}
impl<S, T: NodeValue<S>> Storable<Nodes<S>> for T {
    fn into_data(self) -> Data {
        NodeValue::into_data(self)
    }
}

/// A list of values for a property: an array, a `Vec`, a slice, or a tuple that mixes nodes and
/// descriptions of new ones.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a list of values for this property",
    label = "expected a list, such as `[a, b]`"
)]
pub trait Values<Slot> {
    #[doc(hidden)]
    fn into_list(self) -> Vec<Data>;
}

impl<L, T: Storable<L>, const N: usize> Values<L> for [T; N] {
    fn into_list(self) -> Vec<Data> {
        self.into_iter().map(Storable::into_data).collect()
    }
}
impl<L, T: Storable<L>> Values<L> for Vec<T> {
    fn into_list(self) -> Vec<Data> {
        self.into_iter().map(Storable::into_data).collect()
    }
}
impl<L, T: Storable<L> + Clone> Values<L> for &[T] {
    fn into_list(self) -> Vec<Data> {
        self.iter().cloned().map(Storable::into_data).collect()
    }
}
impl<L, T: Storable<L> + Clone, const N: usize> Values<L> for &[T; N] {
    fn into_list(self) -> Vec<Data> {
        self.as_slice().into_list()
    }
}
impl<L, T: Storable<L> + Clone> Values<L> for &Vec<T> {
    fn into_list(self) -> Vec<Data> {
        self.as_slice().into_list()
    }
}
macro_rules! value_tuples {
    ($(($($name:ident)*))*) => {$(
        impl<Slot, $($name: Storable<Slot>),*> Values<Slot> for ($($name,)*) {
            fn into_list(self) -> Vec<Data> {
                #[allow(non_snake_case)]
                let ($($name,)*) = self;
                vec![$($name.into_data()),*]
            }
        }
    )*};
}
value_tuples!(()(A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)(A B C D E F G H));

/// What a property with several values can be given: a list of [`Values`], or one value.
#[diagnostic::on_unimplemented(
    message = "`{Self}` cannot be stored in this property",
    label = "expected a value or a list of values, such as `[a, b]`",
    note = "nodes are named with `iri(\"https://…\")` or described with `Person::node(|p| …)`"
)]
pub trait OneOrMore<Slot> {
    #[doc(hidden)]
    fn into_whole(self) -> Data;
}

macro_rules! one_or_more {
    ($([$($generics:tt)*] $type:ty;)*) => {$(
        impl<Slot, $($generics)*> OneOrMore<Slot> for $type
        where
            Self: Values<Slot>,
        {
            fn into_whole(self) -> Data {
                Data::List(Values::<Slot>::into_list(self))
            }
        }
    )*};
    (one $([$($generics:tt)*] $type:ty;)*) => {$(
        impl<Slot, $($generics)*> OneOrMore<Slot> for $type
        where
            Self: Storable<Slot>,
        {
            fn into_whole(self) -> Data {
                Storable::<Slot>::into_data(self)
            }
        }
    )*};
}
one_or_more! {
    [T, const N: usize] [T; N];
    [T] Vec<T>;
    [T] & [T];
    [T, const N: usize] & [T; N];
    [T] & Vec<T>;
    [A] (A,);
    [A, B] (A, B);
    [A, B, C] (A, B, C);
    [A, B, C, D] (A, B, C, D);
    [A, B, C, D, E] (A, B, C, D, E);
    [A, B, C, D, E, F] (A, B, C, D, E, F);
}
one_or_more! { one
    [] & str;
    [] String;
    [] & String;
    [] i8; [] i16; [] i32; [] i64; [] isize;
    [] u8; [] u16; [] u32; [] u64; [] usize;
    [] f32; [] f64;
    [] bool;
    [] TypedLiteral;
    [] & TypedLiteral;
    [] DateTime;
    [] Date;
    [] Iri;
    [] & Iri;
    [] NodeData;
    [T: Shape] Context<T>;
    [T: Shape] & Context<T>;
    [K: Kind, V] Expr<K, V>;
}

macro_rules! anything {
    ($($type:ty)*) => {$(
        impl NodeValue<Anything> for $type {
            fn into_data(self) -> Data {
                Data::Value(Operand::<crate::expr::kind::Any>::into_ast(self))
            }
        }
    )*};
}
anything!(
    &str String &String i8 i16 i32 i64 isize u8 u16 u32 u64 usize f32 f64 bool DateTime Date TypedLiteral &TypedLiteral
);

impl<K: Kind, V> NodeValue<Anything> for Expr<K, V> {
    fn into_data(self) -> Data {
        Data::Value(self.ast)
    }
}

// ---------------------------------------------------------------------------------------------
// Changes
// ---------------------------------------------------------------------------------------------

/// What a mutation does to one property. Made by `set`, `add`, `remove` and `unset` of the
/// property.
#[derive(Clone, Debug)]
#[must_use = "a change does nothing until a mutation returns it"]
pub struct Change {
    pub(crate) trail: Trail,
    pub(crate) action: Action,
}

#[derive(Clone, Debug)]
pub(crate) enum Action {
    Set(Data),
    Edit {
        add: Option<Vec<Data>>,
        remove: Option<Vec<NodeId>>,
    },
    /// `forced` clears a required property too.
    Unset {
        forced: bool,
    },
}

impl Change {
    fn new(trail: &Trail, action: Action) -> Self {
        Change { trail: trail.clone(), action }
    }

    /// A change of the property with this label, when the shape has it.
    pub(crate) fn of_label(shape: &'static ShapeMeta, label: &str, action: Action) -> Option<Self> {
        let property = shape.property(label)?;
        Some(Change { trail: Trail::subject(shape).step(property, builtin::root()), action })
    }
}

/// What the closure of a mutation returns: a change, or a tuple, an array or a `Vec` of them.
/// `None` changes nothing, and neither does `()`.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a change of a property",
    label = "expected `p.name().set(…)` or a tuple of such changes"
)]
pub trait Changes {
    #[doc(hidden)]
    fn into_changes(self, _: Seal) -> Vec<Change>;
}

impl Changes for Change {
    fn into_changes(self, _: Seal) -> Vec<Change> {
        vec![self]
    }
}
impl<T: Changes> Changes for Option<T> {
    fn into_changes(self, _: Seal) -> Vec<Change> {
        self.map(|item| item.into_changes(Seal)).unwrap_or_default()
    }
}
impl<T: Changes> Changes for Vec<T> {
    fn into_changes(self, _: Seal) -> Vec<Change> {
        self.into_iter().flat_map(|item| item.into_changes(Seal)).collect()
    }
}
impl<T: Changes, const N: usize> Changes for [T; N] {
    fn into_changes(self, _: Seal) -> Vec<Change> {
        self.into_iter().flat_map(|item| item.into_changes(Seal)).collect()
    }
}
crate::select::tuples!(Changes into_changes Change; ()(A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)
    (A B C D E F G)(A B C D E F G H)(A B C D E F G H I)(A B C D E F G H I J)(A B C D E F G H I J K)
    (A B C D E F G H I J K L)(A B C D E F G H I J K L M)(A B C D E F G H I J K L M N)
    (A B C D E F G H I J K L M N O)(A B C D E F G H I J K L M N O P));

macro_rules! unset {
    () => {
        /// Clears the property. A required property refuses it.
        pub fn unset(&self) -> Change {
            Change::new(&self.trail, Action::Unset { forced: false })
        }

        /// Clears the property, also when it is required.
        pub fn force_unset(&self) -> Change {
            Change::new(&self.trail, Action::Unset { forced: true })
        }
    };
}

impl<K: Kind, C: Cardinality, V> Prop<K, C, V> {
    unset!();
}
impl<S: Shape, C: Cardinality> Node<S, C> {
    unset!();
}
impl<T> ListProp<T> {
    unset!();
}

impl<K: Kind, C: Single, V> Prop<K, C, V> {
    /// Stores a value: `p.name().set("Moa")`, or in an update one computed from what is stored:
    /// `p.score().set(p.score() + 1)`.
    pub fn set(&self, value: impl Assignable<K>) -> Change {
        Change::new(&self.trail, Action::Set(Data::Value(value.into_ast())))
    }
}

impl<K: Kind, V> Prop<K, Many, V> {
    /// Replaces the values by these: `p.nick_names().set(["Mo", "M"])`.
    pub fn set(&self, values: impl OneOrMore<Literals<K>>) -> Change {
        Change::new(&self.trail, Action::Set(values.into_whole()))
    }
}

impl<S: Shape, C: Single> Node<S, C> {
    /// Points the relation to a node, or to a new one: `p.best_friend().set(iri("…"))`,
    /// `p.best_friend().set(Person::node(|f| f.name().set("Jinx")))`.
    pub fn set(&self, node: impl NodeValue<S>) -> Change {
        Change::new(&self.trail, Action::Set(node.into_data()))
    }
}

impl<S: Shape> Node<S, Many> {
    /// Replaces the nodes by these.
    pub fn set(&self, nodes: impl OneOrMore<Nodes<S>>) -> Change {
        Change::new(&self.trail, Action::Set(nodes.into_whole()))
    }

    /// Adds nodes to those there are. With `remove` on the same relation it is one change.
    pub fn add(&self, nodes: impl OneOrMore<Nodes<S>>) -> Change {
        let add = match nodes.into_whole() {
            Data::List(nodes) => nodes,
            node => vec![node],
        };
        Change::new(&self.trail, Action::Edit { add: Some(add), remove: None })
    }

    /// Takes nodes away.
    pub fn remove(&self, nodes: impl NodeIds) -> Change {
        Change::new(&self.trail, Action::Edit { add: None, remove: Some(nodes.into_ids(Seal)) })
    }
}

impl<T: ValueType> ListProp<T> {
    /// Stores these members, in this order, instead of the list there is.
    pub fn set(&self, members: impl Values<T::Slot>) -> Change {
        Change::new(&self.trail, Action::Set(Data::List(members.into_list())))
    }
}

/// The description of a node that is created with the node that points to it. Made by
/// `Person::node(|p| …)`.
///
/// Its shape is the shape of the property or one that extends it.
#[derive(Clone, Debug)]
#[must_use = "a node does nothing until a mutation stores it"]
pub struct NodeData {
    pub(crate) shape: &'static ShapeMeta,
    pub(crate) id: Option<NodeId>,
    pub(crate) changes: Vec<Change>,
    pub(crate) problem: Option<String>,
    depth: usize,
}

impl NodeData {
    fn of<S: Shape, T: Changes>(
        shape: &'static ShapeMeta,
        data: impl FnOnce(S::Fields<S, One>) -> T,
    ) -> Self {
        let mut node = NodeData::empty(shape, None);
        match one_deeper(|| changes_of::<S, T>(shape, data)) {
            Some(changes) => changes.into_iter().for_each(|change| node.add(change)),
            None => node.problem = Some(node_too_deep()),
        }
        node
    }

    /// One more change. What nests too deep is a problem instead, so that nothing deeper exists.
    pub(crate) fn add(&mut self, change: Change) {
        let depth = match &change.action {
            Action::Set(data) => data.depth(),
            Action::Edit { add: Some(add), .. } => add.iter().map(Data::depth).max().unwrap_or(0),
            Action::Edit { .. } | Action::Unset { .. } => 0,
        };
        if depth < MAX_DEPTH {
            self.depth = self.depth.max(depth + 1);
            self.changes.push(change);
        } else {
            self.problem.get_or_insert_with(node_too_deep);
        }
    }

    /// Describes a node of a shape that is only [known at run time](crate::dynamic).
    pub fn from_shape<T: Changes>(
        shape: impl RuntimeShape,
        data: impl FnOnce(Node<Dynamic, One>) -> T,
    ) -> Self {
        let (shape, problem) = shape_or_problem(shape);
        NodeData { problem, ..NodeData::of::<Dynamic, T>(shape, data) }
    }

    pub(crate) fn empty(shape: &'static ShapeMeta, id: Option<String>) -> Self {
        NodeData {
            shape,
            id: id.map(|id| Iri::from(id).into()),
            changes: Vec::new(),
            problem: None,
            depth: 1,
        }
    }

    /// The id, unless it is a context or has a prefix to expand.
    pub(crate) fn exact_id(&self) -> Option<String> {
        match &self.id.as_ref()?.0 {
            IdSource::Exact(id) | IdSource::Text(id) => Some(id.clone()),
            _ => None,
        }
    }

    /// Checks a node that is to be created as it is.
    pub(crate) fn check(&self) -> Result<()> {
        Error::many(ErrorKind::Validation, self.problem.clone().into_iter().collect())?;
        write_data(self.shape, self.id.as_ref(), Some(&self.changes), Mode::Complete).map(drop)
    }

    /// Names the node. Without a name the store gives it one.
    pub fn with_id(mut self, id: impl Into<NodeId>) -> Self {
        self.id = Some(id.into());
        self
    }

    /// The id, when it is all there is: a reference and no description.
    pub(crate) fn reference(&self) -> Option<&NodeId> {
        self.id.as_ref().filter(|_| self.changes.is_empty())
    }
}

fn node_too_deep() -> String {
    let instead = "describe the inner nodes in a mutation of their own, or declare a property that holds a \
                   long list as a List.";
    too_deep("A described node", instead)
}

fn changes_of<S: Shape, T: Changes>(
    shape: &'static ShapeMeta,
    data: impl FnOnce(S::Fields<S, One>) -> T,
) -> Vec<Change> {
    merge(data(Handle::wrap(Node::new(Trail::subject(shape)))).into_changes(Seal))
}

/// The last change of a property counts, in the place of the first; `add` and `remove` go together.
fn merge(changes: Vec<Change>) -> Vec<Change> {
    let same = |a: &Change, b: &Change| {
        a.trail.path.len() == 1
            && b.trail.path.len() == 1
            && a.trail.path[0].label() == b.trail.path[0].label()
            && a.trail.problem.is_none()
            && b.trail.problem.is_none()
    };
    let mut merged: Vec<Change> = Vec::new();
    for change in changes {
        let Some(known) = merged.iter_mut().find(|known| same(known, &change)) else {
            merged.push(change);
            continue;
        };
        match (&mut known.action, change.action) {
            (Action::Edit { add, remove }, Action::Edit { add: more, remove: less }) => {
                if let Some(more) = more {
                    add.get_or_insert_with(Vec::new).extend(more);
                }
                if let Some(less) = less {
                    remove.get_or_insert_with(Vec::new).extend(less);
                }
            }
            (Action::Edit { .. }, _) | (_, Action::Edit { .. }) => {
                known.trail.problem = Some(format!(
                    "'{}' is replaced and also added to or removed from: do one of them.",
                    known.trail.path[0].label()
                ));
            }
            (known, action) => *known = action,
        }
    }
    merged
}

fn shape_or_problem(shape: impl RuntimeShape) -> (&'static ShapeMeta, Option<String>) {
    match shape.runtime_shape(Seal, None) {
        Ok(shape) => (shape, None),
        Err(problem) => (builtin::root(), Some(problem)),
    }
}

/// An `rdf:List` spelled out cell by cell, for a property that is not declared as a
/// [`List`](crate::List).
///
/// ```
/// # use linked_core::{prelude::*, rdf_list, Anything};
/// # #[derive(Shape)]
/// # struct Note { #[property(path = "https://example.org/extra")] extra: Option<Anything> }
/// let query = Note::update(|n| n.extra().set(rdf_list(("a", iri("https://example.org/b"))))).for_("urn:n1");
/// # query.to_json().unwrap();
/// ```
pub fn rdf_list(members: impl Values<Nodes<Anything>>) -> NodeData {
    cells(members.into_list(), None)
}

/// As [`rdf_list`], with names for the cells: `<base>.0`, `<base>.1` and so on.
pub fn rdf_list_at(base: impl Into<String>, members: impl Values<Nodes<Anything>>) -> NodeData {
    cells(members.into_list(), Some(base.into()))
}

pub(crate) fn cells(members: Vec<Data>, base: Option<String>) -> NodeData {
    let shape = builtin::list();
    let set = |label, data| Change::of_label(shape, label, Action::Set(data));
    let end = NodeData::empty(shape, Some(crate::ontologies::rdf::nil.into()));
    members.into_iter().enumerate().rev().fold(end, |rest, (index, member)| {
        let mut cell = NodeData::empty(shape, base.as_ref().map(|base| format!("{base}.{index}")));
        [set("first", member), set("rest", Data::Node(rest))]
            .into_iter()
            .flatten()
            .for_each(|part| cell.add(part));
        cell
    })
}

// ---------------------------------------------------------------------------------------------
// Writing data
// ---------------------------------------------------------------------------------------------

/// A target or an id to delete: a name, or a context by its own name.
fn target_json(source: IdSource, context_by_value: bool) -> Result<Json, String> {
    match source {
        IdSource::Context { name, value } if value.is_none() || !context_by_value => {
            Ok(Json::Context { name, property: None, value: value.transpose()? })
        }
        source => read_id(source).map(Json::String),
    }
}

/// The property a change is about, as the shape being written has it.
pub(crate) fn changed_property(
    change: &Change,
    shape: &'static ShapeMeta,
) -> Result<&'static PropertyMeta, String> {
    let trail = &change.trail;
    if let Some(problem) = &trail.problem {
        return Err(problem.clone());
    }
    let [property] = trail.path[..] else {
        return Err(format!(
            "A change is about a property of the node itself, not about '{}'. Describe a related node with \
             `Shape::node(…)`, or change it in a mutation of its own.",
            trail.labels()
        ));
    };
    if trail.context.is_some() {
        return Err(format!(
            "'{}' of a context is a value to read; it cannot be changed here.",
            property.label()
        ));
    }
    let known = shape.property(property.label()).filter(|known| {
        shape.lineage().any(|ancestor| ancestor.id() == property.owner().id()) || known.id() == property.id()
    });
    known.ok_or_else(|| {
        format!(
            "Invalid property key: {}. The shape {} has no property of this name{}.",
            property.label(),
            shape.name(),
            if shape.property(property.label()).is_some() { " that is the one given" } else { "" }
        )
    })
}

impl Encoder {
    pub(crate) fn data(
        &mut self,
        shape: &'static ShapeMeta,
        id: Option<&NodeId>,
        named: bool,
        changes: &[Change],
    ) -> Json {
        let mut out = Object::new();
        if let Some(id) = id {
            let id = read_data_id(id.0.clone());
            out.put_some("__id", self.take(id).map(Json::String));
        }
        if named {
            out.put("__shape", Json::string(shape.id()));
        }
        for change in changes {
            let property = changed_property(change, shape);
            let Some(property) = self.take(property) else { continue };
            // What stands in the data of a node starts at that node.
            let value = self.apart(change.trail.scope, shape, |own| own.action(property, &change.action));
            out.put(property.label(), value);
        }
        out.into_json()
    }

    fn action(&mut self, property: &'static PropertyMeta, action: &Action) -> Json {
        match action {
            Action::Unset { .. } => Json::single("@unset", Json::Bool(true)),
            Action::Set(Data::List(values)) => {
                Json::single("@list", values.iter().map(|value| self.datum(property, value)).collect())
            }
            Action::Set(value) => self.datum(property, value),
            Action::Edit { add, remove } => {
                if property.value_shape().is_none() {
                    self.problem(format!(
                        "add() and remove() need a property with a shape for its values, and '{}' has none: \
                         set() the whole list instead.",
                        property.label()
                    ));
                }
                let mut out = Object::new();
                if let Some(add) = add {
                    out.put("@add", add.iter().map(|value| self.datum(property, value)).collect());
                }
                if let Some(remove) = remove {
                    let ids = remove.iter().filter_map(|id| {
                        let id = read_data_id(id.0.clone());
                        self.take(id).map(Json::String)
                    });
                    out.put("@remove", ids.collect());
                }
                out.into_json()
            }
        }
    }

    fn datum(&mut self, property: &'static PropertyMeta, value: &Data) -> Json {
        match value {
            Data::Value(ast) => self.value(ast),
            Data::List(_) => {
                self.problem(format!("A list inside a list is no value of '{}'.", property.label()));
                Json::Null
            }
            Data::Node(node) => {
                if let Some(problem) = &node.problem {
                    self.problem(problem.clone());
                }
                if let Some(id) = node.reference() {
                    let id = read_data_id(id.0.clone());
                    return self.take(id).map_or(Json::Null, |id| Json::single("@id", Json::String(id)));
                }
                let expected = property.value_shape();
                if let Some(expected) = expected.filter(|expected| !node.shape.is_a(expected)) {
                    self.problem(format!(
                        "A value of '{}' must have the shape {} or one that extends it; got a {}.",
                        property.label(),
                        expected.name(),
                        node.shape.name()
                    ));
                }
                let named = expected.is_none_or(|expected| expected.id() != node.shape.id());
                self.data(node.shape, node.id.as_ref(), named, &node.changes)
            }
        }
    }
}

/// Checks the data against its shape and writes it, or tells everything that is wrong.
fn write_data(
    shape: &'static ShapeMeta,
    id: Option<&NodeId>,
    changes: Option<&[Change]>,
    mode: Mode,
) -> Result<(Json, BTreeSet<&'static str>)> {
    shape.check()?;
    let Some(changes) = changes else {
        return Err(Error::query("The mutation has no data: give it with set()."));
    };
    let mut encoder = Encoder::about(Scope::INNERMOST, shape);
    let json = encoder.data(shape, id, false, changes);
    let extensions = std::mem::take(&mut encoder.extensions);
    encoder.finish()?;
    Error::many(ErrorKind::Validation, validate::check(shape, changes, mode))?;
    Ok((json, extensions))
}

// ---------------------------------------------------------------------------------------------
// The mutations
// ---------------------------------------------------------------------------------------------

/// The mutations every shape can start: `Person::create(…)`, `Person::update(…)` and so on.
///
/// `#[derive(Shape)]` implements it; it is in the [`prelude`](crate::prelude). Records of named
/// graphs have [`GraphShape`](crate::GraphShape) instead.
pub trait Mutations: Queries {
    /// Creates a node:
    /// `Person::create(|p| (p.name().set("Moa"), p.friends().set([iri("https://example.org/jinx")])))`.
    fn create<T: Changes>(data: impl FnOnce(Self::Fields<Self, One>) -> T) -> Create<Self> {
        Create::on(Self::shape()).set(data)
    }

    /// Describes a node to create together with the one that points to it.
    fn node<T: Changes>(data: impl FnOnce(Self::Fields<Self, One>) -> T) -> NodeData {
        NodeData::of::<Self, T>(Self::shape(), data)
    }

    /// Changes nodes: `Person::update(|p| p.score().set(p.score() + 1)).for_("https://…")`.
    /// What the data does not mention stays as it is.
    fn update<T: Changes>(data: impl FnOnce(Self::Fields<Self, One>) -> T) -> Update<Self> {
        Update::on(Self::shape()).set(data)
    }

    /// Changes the node with a known id, or creates it.
    fn upsert<T: Changes>(data: impl FnOnce(Self::Fields<Self, One>) -> T) -> Upsert<Self> {
        Upsert::on(Self::shape()).set(data)
    }

    /// Deletes one node or several, by id.
    fn delete(nodes: impl NodeIds) -> Delete<Self> {
        Delete::new(Some(Self::shape()), Which::ids(nodes))
    }

    /// Deletes every node of the shape.
    fn delete_all() -> Delete<Self, ()> {
        Delete::new(Some(Self::shape()), Which::All)
    }

    /// Deletes the nodes that meet a condition. [`where_`](Delete::where_) adds another.
    fn delete_where<T: Condition>(condition: impl FnOnce(Self::Fields<Self, One>) -> T) -> Delete<Self, ()> {
        Delete::<Self, ()>::new(Some(Self::shape()), Which::All).where_(condition)
    }
}

struct Draft {
    shape: &'static ShapeMeta,
    /// That of the closures that say which nodes to change.
    scope: Scope,
    changes: Option<Vec<Change>>,
    id: Option<NodeId>,
    target: Option<Target>,
    transaction: TransactionId,
    problems: Vec<String>,
}

#[derive(Clone)]
enum Target {
    Node(NodeId),
    All,
    Where(Ast),
}

impl Clone for Draft {
    fn clone(&self) -> Self {
        Draft {
            shape: self.shape,
            scope: self.scope,
            changes: self.changes.clone(),
            id: self.id.clone(),
            target: self.target.clone(),
            transaction: self.transaction.clone(),
            problems: self.problems.clone(),
        }
    }
}

macro_rules! drafts {
    ($($(#[$doc:meta])* $name:ident $(<$a:ident = $row:ty>)? -> $answer:ty;)*) => {$(
        $(#[$doc])*
        #[must_use = "a query does nothing until it is sent"]
        pub struct $name<S $(, $a = $row)?> {
            data: Draft,
            kind: PhantomData<fn() -> (S, $($a)?)>,
        }

        impl<S $(, $a)?> Clone for $name<S $(, $a)?> {
            fn clone(&self) -> Self {
                $name { data: self.data.clone(), kind: PhantomData }
            }
        }

        impl<S $(, $a)?> std::fmt::Debug for $name<S $(, $a)?> {
            fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                encode::debug(f, stringify!($name), self.write())
            }
        }

        impl<S> $name<S> {
            fn on(shape: &'static ShapeMeta) -> Self {
                let data = Draft {
                    shape,
                    scope: Scope::next(),
                    changes: None,
                    id: None,
                    target: None,
                    transaction: TransactionId::default(),
                    problems: Vec::new(),
                };
                $name { data, kind: PhantomData }
            }
        }

        impl<S: Shape $(, $a)?> $name<S $(, $a)?> {
            /// The data. A second call replaces what the first gave.
            pub fn set<T: Changes>(mut self, data: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
                self.data.changes = Some(changes_of::<S, T>(self.data.shape, data));
                self
            }
        }

        impl<S: Mutations> $name<S> {
            /// A mutation without data yet; give it with `set`.
            pub fn new() -> Self {
                $name::on(S::shape())
            }
        }

        impl<S: Mutations> Default for $name<S> {
            fn default() -> Self {
                $name::new()
            }
        }

        impl $name<Dynamic> {
            /// A mutation on a shape that is only [known at run time](crate::dynamic).
            pub fn from_shape(shape: impl RuntimeShape) -> Self {
                let (shape, problem) = shape_or_problem(shape);
                let mut mutation = $name::on(shape);
                mutation.data.problems.extend(problem);
                mutation
            }
        }

        impl<S: 'static $(, $a: Written)?> $name<S $(, $a)?> {
            fn to_request(&self) -> Result<Request> {
                Ok(Request::new(QueryKind::$name, self.write()?).about(self.data.shape))
            }
            fn checked(&self, answer: Value) -> Result<Value, Misfit> {
                <$answer as Written>::check(answer, self.data.shape)
            }
            fn answer_reader(&self) -> AnswerReader<$answer> {
                <$answer as Written>::reader(self.data.shape)
            }
        }
        impl_query!([S: 'static $(, $a: Written)?] $name<S $(, $a)?>, QueryKind::$name, $answer, in transactions);
    )*};
}
drafts! {
    /// A query that creates a node. Made by [`Person::create`](Mutations::create). It answers the
    /// new node with [what was stored](crate::Stored).
    Create -> Row<Stored<S>>;
    /// A query that changes nodes. Made by [`Person::update`](Mutations::update); say which with
    /// `for_`, `where_` or `for_all`. For one node it answers what was stored, and for more it
    /// answers nothing.
    Update<A = Row<Stored<S>>> -> A;
    /// A query that changes the node with a known id, or creates it. Made by
    /// [`Person::upsert`](Mutations::upsert); say which node with `for_`. It
    /// answers the node with what was stored.
    Upsert -> Row<Stored<S>>;
}

impl<S: Shape> Create<S> {
    pub(crate) fn of_node(node: NodeData) -> Self {
        let mut create = Create::on(node.shape);
        create.data.problems.extend(node.problem);
        create.data.id = node.id;
        create.data.changes = Some(node.changes);
        create
    }

    /// More data, after what there is.
    pub(crate) fn and_set<T: Changes>(mut self, data: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        let mut changes = self.data.changes.take().unwrap_or_default();
        changes.extend(changes_of::<S, T>(self.data.shape, data));
        self.data.changes = Some(changes);
        self
    }
}

impl<S> Create<S> {
    /// Names the new node. Without a name the store gives it one.
    pub fn with_id(mut self, id: impl Into<NodeId>) -> Self {
        self.data.id = Some(id.into());
        self
    }

    fn write(&self) -> Result<Json> {
        let draft = &self.data;
        Error::many(ErrorKind::Query, draft.problems.clone())?;
        let mut out = encode::envelope();
        out.put("op", Json::string("create"));
        out.put("shape", Json::string(draft.shape.id()));
        let (data, extensions) =
            write_data(draft.shape, draft.id.as_ref(), draft.changes.as_deref(), Mode::Complete)?;
        if let Some(extension) = extensions.first() {
            return Err(Error::query(format!(
                "A create cannot call the query extension '{extension}': it has values only. Compute the value before, \
                 or change the node with an update afterwards."
            )));
        }
        out.put("data", data);
        out.put_some("txId", draft.transaction.0.as_ref().map(Json::string));
        Ok(out.into_json())
    }
}

macro_rules! for_one {
    ($($name:ident)*) => {$(
        impl<S> $name<S> {
            /// Says which node.
            pub fn for_(mut self, node: impl Into<NodeId>) -> Self {
                self.data.aim(Target::Node(node.into()));
                self
            }
        }
    )*};
}
for_one!(Update Upsert);

impl<S, A> Update<S, A> {
    /// Changes every node of the shape.
    pub fn for_all(mut self) -> Update<S, ()> {
        self.data.aim(Target::All);
        Update { data: self.data, kind: PhantomData }
    }

    fn write(&self) -> Result<Json> {
        self.data.write("update")
    }
}

impl<S: Shape, A> Update<S, A> {
    /// Changes the nodes that meet a condition. Each `where_` adds one: the nodes meet them all.
    /// With `for_` it is refused: to change one node only if a condition holds, name it in the
    /// condition, `p.equals(id) & …`.
    pub fn where_<T: Condition>(mut self, condition: impl FnOnce(S::Fields<S, One>) -> T) -> Update<S, ()> {
        let node = Handle::wrap(Node::new(Trail::of(self.data.scope, self.data.shape)));
        self.data.aim(Target::Where(condition(node).into_condition()));
        Update { data: self.data, kind: PhantomData }
    }
}

impl<S> Upsert<S> {
    fn write(&self) -> Result<Json> {
        self.data.write("upsert")
    }
}

/// How one node is changed only if a condition holds.
const ONE_IF: &str = "To touch one node only if a condition holds, name it in the condition: \
                      `|p| p.equals(id) & p.name().equals(\"Moa\")`.";

impl Draft {
    /// Conditions add up. Any other second target is a mistake that could change the wrong nodes.
    fn aim(&mut self, target: Target) {
        self.target = Some(match (self.target.take(), target) {
            (Some(Target::Where(known)), Target::Where(condition)) => {
                Target::Where(narrow(Some(known), condition))
            }
            (Some(Target::All), condition @ Target::Where(_)) => condition,
            (Some(known), _) => {
                self.problems.push(format!(
                    "An update or upsert has one target: the nodes that meet a condition, one node, or all. Call one of \
                     where_(), for_() and for_all(), and the last two only once. {ONE_IF}"
                ));
                known
            }
            (None, target) => target,
        });
    }

    fn write(&self, op: &str) -> Result<Json> {
        Error::many(ErrorKind::Query, self.problems.clone())?;
        let Some(target) = &self.target else {
            return Err(Error::query(if op == "upsert" {
                "An upsert needs the node it is about: name it with for_()."
            } else {
                "An update needs its nodes: say which with for_(), where_() or for_all()."
            }));
        };
        let (data, extensions) = write_data(self.shape, None, self.changes.as_deref(), Mode::Partial)?;
        let mut encoder = Encoder::about(self.scope, self.shape);
        encoder.extensions = extensions;
        let mut out = encode::envelope();
        out.put("op", Json::string(op));
        out.put("shape", Json::string(self.shape.id()));
        let (mode, last) = match target {
            Target::Node(id) => {
                let id = target_json(id.0.clone(), true);
                ("for", encoder.take(id).map(|id| ("targetId", id)))
            }
            Target::All => ("forAll", None),
            Target::Where(condition) => ("where", Some(("where", encoder.condition(condition)))),
        };
        encode::needs(&encoder, &mut out);
        encoder.finish()?;
        out.put("mode", Json::string(mode));
        out.put("data", data);
        if let Some((key, value)) = last {
            out.put(key, value);
        }
        out.put_some("txId", self.transaction.0.as_ref().map(Json::string));
        Ok(out.into_json())
    }
}

/// What a delete by id answers.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DeleteResponse {
    /// The nodes that were there and are gone, with those that belonged to them.
    pub deleted: Vec<Iri>,
    /// How many.
    pub count: u64,
}

/// A query that deletes nodes. Made by [`Person::delete`](Mutations::delete),
/// [`delete_all`](Mutations::delete_all), [`delete_where`](Mutations::delete_where), and for
/// nodes of any shape by [`Resource::delete`](crate::Resource::delete).
///
/// A delete by id answers a [`DeleteResponse`]; the others answer nothing.
#[must_use = "a query does nothing until it is sent"]
pub struct Delete<S, A = DeleteResponse> {
    data: DeleteData,
    kind: PhantomData<fn() -> (S, A)>,
}

#[derive(Clone)]
struct DeleteData {
    shape: Option<&'static ShapeMeta>,
    /// That of the closures that say which nodes to delete.
    scope: Scope,
    mode: Which,
    transaction: TransactionId,
    problems: Vec<String>,
}

#[derive(Clone)]
enum Which {
    Ids { ids: Vec<NodeId>, keep_incoming: bool },
    All,
    Where(Ast),
}

impl Which {
    fn ids(nodes: impl NodeIds) -> Self {
        Which::Ids { ids: nodes.into_ids(Seal), keep_incoming: false }
    }
}

impl<S, A> Clone for Delete<S, A> {
    fn clone(&self) -> Self {
        Delete { data: self.data.clone(), kind: PhantomData }
    }
}

impl<S, A> std::fmt::Debug for Delete<S, A> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        encode::debug(f, "Delete", self.write())
    }
}

impl Delete<Resource> {
    pub(crate) fn any_shape(nodes: impl NodeIds) -> Self {
        Delete::new(None, Which::ids(nodes))
    }
}

impl<A> Delete<Dynamic, A> {
    fn on(shape: impl RuntimeShape, mode: impl FnOnce(&'static ShapeMeta) -> Which) -> Self {
        let (shape, problem) = shape_or_problem(shape);
        let mut delete = Delete::new(Some(shape), mode(shape));
        delete.data.problems.extend(problem);
        delete
    }
}

/// For shapes that are only [known at run time](crate::dynamic).
impl Delete<Dynamic> {
    /// Deletes one node or several, by id.
    pub fn from_shape(shape: impl RuntimeShape, nodes: impl NodeIds) -> Self {
        Delete::on(shape, |_| Which::ids(nodes))
    }

    /// Deletes every node of the shape.
    pub fn all_from_shape(shape: impl RuntimeShape) -> Delete<Dynamic, ()> {
        Delete::on(shape, |_| Which::All)
    }

    /// Deletes the nodes that meet a condition:
    /// `Delete::where_from_shape(shape, |p| p.value("name").equals("Moa"))`.
    pub fn where_from_shape<T: Condition>(
        shape: impl RuntimeShape,
        condition: impl FnOnce(Node<Dynamic, One>) -> T,
    ) -> Delete<Dynamic, ()> {
        Delete::all_from_shape(shape).where_(condition)
    }
}

impl<S: Shape> Delete<S> {
    /// Deletes a node that is written again right after: links to it stay.
    pub(crate) fn to_replace(node: &str) -> Self {
        Delete::new(Some(S::shape()), Which::Ids { ids: iri(node).into_ids(Seal), keep_incoming: true })
    }
}

impl<S: Shape, A> Delete<S, A> {
    /// Deletes only the nodes that also meet this condition, besides that of
    /// [`delete_where`](Mutations::delete_where). A delete by id takes none: name the node in the
    /// condition, `p.equals(id) & …`.
    pub fn where_<T: Condition>(mut self, condition: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        let shape = self.data.shape.unwrap_or(builtin::root());
        let node = Handle::wrap(Node::new(Trail::of(self.data.scope, shape)));
        let condition = condition(node).into_condition();
        match &mut self.data.mode {
            Which::Where(known) => *known = narrow(Some(known.clone()), condition),
            mode @ Which::All => *mode = Which::Where(condition),
            Which::Ids { .. } => {
                self.data
                    .problems
                    .push(format!("A delete by id takes no condition: use delete_where(). {ONE_IF}"));
            }
        }
        self
    }
}

impl<S, A> Delete<S, A> {
    fn new(shape: Option<&'static ShapeMeta>, mode: Which) -> Self {
        let data = DeleteData {
            shape,
            scope: Scope::next(),
            mode,
            transaction: TransactionId::default(),
            problems: Vec::new(),
        };
        Delete { data, kind: PhantomData }
    }

    fn write(&self) -> Result<Json> {
        let DeleteData { shape, scope, mode, transaction, problems } = &self.data;
        Error::many(ErrorKind::Query, problems.clone())?;
        let mut encoder = Encoder::about(*scope, shape.unwrap_or(builtin::root()));
        let mut out = encode::envelope();
        out.put("op", Json::string("delete"));
        if let Some(shape) = shape {
            shape.check()?;
            out.put("shape", Json::string(shape.id()));
        }
        match mode {
            Which::Ids { ids, keep_incoming } => {
                if ids.is_empty() {
                    encoder.problem("A delete needs at least one id.");
                }
                out.put("mode", Json::string(if shape.is_some() { "ids" } else { "shapeless" }));
                let ids = ids.iter().filter_map(|id| {
                    let id = target_json(id.0.clone(), false);
                    encoder.take(id)
                });
                out.put("ids", ids.collect());
                out.put_some("keepIncoming", keep_incoming.then_some(Json::Bool(true)));
            }
            Which::All => out.put("mode", Json::string("all")),
            Which::Where(condition) => {
                out.put("mode", Json::string("where"));
                out.put("where", encoder.condition(condition));
            }
        }
        encode::needs(&encoder, &mut out);
        encoder.finish()?;
        out.put_some("txId", transaction.0.as_ref().map(Json::string));
        Ok(out.into_json())
    }
}

impl<S, A: Written> Delete<S, A> {
    fn to_request(&self) -> Result<Request> {
        let request = Request::new(QueryKind::Delete, self.write()?);
        Ok(match self.data.shape {
            Some(shape) => request.about(shape),
            None => request,
        })
    }

    fn checked(&self, answer: Value) -> Result<Value, Misfit> {
        A::check(answer, self.data.shape.unwrap_or(builtin::root()))
    }

    fn answer_reader(&self) -> AnswerReader<A> {
        A::reader(self.data.shape.unwrap_or(builtin::root()))
    }
}
impl_query!([S, A: Written] Delete<S, A>, QueryKind::Delete, A, in transactions);

impl FromIterator<Json> for Json {
    fn from_iter<T: IntoIterator<Item = Json>>(items: T) -> Self {
        Json::Array(items.into_iter().collect())
    }
}
