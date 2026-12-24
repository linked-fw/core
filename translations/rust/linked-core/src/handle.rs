//! What the closure of a query gets: the node, and from it every property as a method.

use std::marker::PhantomData;
use std::ops::Deref;
use std::sync::Arc;

use crate::answer::{at_most_one, exactly_one, Counted, Read};
use crate::ast::{inner_condition, Ast, Quantified, Scope, Segments};
use crate::builtin::{self, Resource};
use crate::catalog::Catalog;
use crate::depth::one_deeper;
use crate::expr::kind::{Bool, Kind, Number, Text};
use crate::expr::{Condition, Expr, Operand, Operands};
use crate::iri::{IdSource, NodeId, NodeIds};
use crate::meta::{PropertyMeta, ShapeMeta};
use crate::registry;
use crate::seal::Seal;
use crate::selection::{every_property, sub_select_too_deep, Card, Selection, SubSelect};
use crate::shape::{Handle, Shape};

/// Exactly one value: the node itself, or a property that its shape requires.
#[derive(Clone, Copy, Debug)]
pub enum One {}

/// One value or none.
#[derive(Clone, Copy, Debug)]
pub enum Optional {}

/// Any number of values.
#[derive(Clone, Copy, Debug)]
pub enum Many {}

/// How many values are at the end of a path: [`One`], [`Optional`] or [`Many`]. It decides what a
/// query answers for the path: `T`, `Option<T>` or `Vec<T>`.
pub trait Cardinality: Sized + 'static {
    /// What a query answers.
    type Of<T: Send + 'static>: Send + 'static;
    /// The same when values may be missing: [`Optional`] for one, [`Many`] for several.
    type OrNone: Cardinality;
    #[doc(hidden)]
    const LIST: bool;
    #[doc(hidden)]
    fn gather<T: Send + 'static>(values: Vec<T>, _: Seal) -> Read<Self::Of<T>>;
}

/// At most one value: [`One`] or [`Optional`].
pub trait Single: Cardinality {}
impl Single for One {}
impl Single for Optional {}

impl Cardinality for One {
    type Of<T: Send + 'static> = T;
    type OrNone = Optional;
    const LIST: bool = false;
    fn gather<T: Send + 'static>(values: Vec<T>, _: Seal) -> Read<T> {
        exactly_one(values)
    }
}

impl Cardinality for Optional {
    type Of<T: Send + 'static> = Option<T>;
    type OrNone = Optional;
    const LIST: bool = false;
    fn gather<T: Send + 'static>(values: Vec<T>, _: Seal) -> Read<Option<T>> {
        at_most_one(values)
    }
}

impl Cardinality for Many {
    type Of<T: Send + 'static> = Vec<T>;
    type OrNone = Many;
    const LIST: bool = true;
    fn gather<T: Send + 'static>(values: Vec<T>, _: Seal) -> Read<Vec<T>> {
        Ok(values)
    }
}

/// A filter on one segment of a path.
#[derive(Clone, Debug)]
pub struct PathFilter {
    pub(crate) index: usize,
    pub(crate) condition: Ast,
}

/// The context that a path starts at.
#[derive(Clone, Debug)]
pub(crate) struct Origin {
    name: String,
    value: Option<Result<String, String>>,
}

/// A path as it is being walked.
#[derive(Clone, Debug)]
pub struct Trail {
    /// The context the path starts at, instead of the subject.
    pub(crate) context: Option<Origin>,
    pub(crate) path: Segments,
    /// The node the path starts at.
    pub(crate) scope: Scope,
    /// The shape that the node at the end is read as.
    pub(crate) shape: &'static ShapeMeta,
    /// Where other shapes are looked up; without one, in the registry.
    pub(crate) catalog: Option<&'static Catalog>,
    pub(crate) filter: Option<Arc<PathFilter>>,
    pub(crate) problem: Option<String>,
}

impl Trail {
    pub(crate) fn subject(shape: &'static ShapeMeta) -> Self {
        Trail {
            context: None,
            path: Vec::new(),
            scope: Scope::next(),
            shape,
            catalog: shape.catalog(),
            filter: None,
            problem: None,
        }
    }

    /// The start of a path from one of the nodes at the end of this one.
    fn member(&self) -> Self {
        Trail { catalog: self.catalog, ..Trail::subject(self.shape) }
    }

    pub(crate) fn step(&self, property: &'static PropertyMeta, shape: &'static ShapeMeta) -> Self {
        let mut next = self.clone();
        next.path.push(property);
        next.shape = shape;
        next
    }

    pub(crate) fn fail(mut self, problem: impl Into<String>) -> Self {
        self.problem.get_or_insert(problem.into());
        self
    }

    /// The path as a value. The wire has no place for a filter inside it.
    pub(crate) fn to_ast(&self) -> Ast {
        if let Some(problem) = self.no_value() {
            return Ast::Invalid(problem);
        }
        match &self.context {
            Some(Origin { name, value }) => match (self.path.last(), value) {
                (_, Some(Err(problem))) => Ast::Invalid(problem.clone()),
                (Some(_), None) => Ast::Invalid(format!(
                    "The context \"{name}\" has no value, and its property '{}' is read off one: give it \
                     with_value().",
                    self.labels()
                )),
                (last, value) => Ast::Context {
                    name: name.clone(),
                    property: last.map(|property| property.label.clone()),
                    value: value.clone().and_then(Result::ok),
                },
            },
            None => Ast::Path(self.path.clone(), self.scope),
        }
    }

    fn no_value(&self) -> Option<String> {
        self.problem.clone().or_else(|| {
            self.filter.as_ref().map(|_| {
                format!(
                    "The where_() inside '{}' would be lost in a condition or a computed value: put its \
                     condition into some(), every() or none() of the relation.",
                    self.labels()
                )
            })
        })
    }

    pub(crate) fn labels(&self) -> String {
        labels(&self.path)
    }

    fn filtered(mut self, condition: Ast) -> Self {
        if self.context.is_some() {
            return self.fail(context_problem("filtered"));
        }
        if self.filter.is_some() {
            return self.fail("A path takes one where_(). To say more about the members, use some(), every() or none() inside it.");
        }
        let index = self.path.len().saturating_sub(1);
        self.filter = Some(Arc::new(PathFilter { index, condition }));
        self
    }

    /// For a place where the wire has no filter.
    pub(crate) fn unfiltered(self, place: &str) -> Self {
        match self.filter {
            Some(_) => self.fail(format!("The where_() before {place} would be lost: leave it out.")),
            None => self,
        }
    }

    /// For a value made of several ones: core reads those off the subject, not off the context.
    fn without_context(self, asked: &str) -> Self {
        match self.context {
            Some(_) => self.fail(context_problem(asked)),
            None => self,
        }
    }

    pub(crate) fn quantified(&self, (member_scope, predicate): (Scope, Ast), negated: bool) -> Ast {
        if let Some(problem) = self.no_value() {
            return Ast::Invalid(problem);
        }
        if self.context.is_some() {
            return Ast::Invalid(context_problem("asked about its members"));
        }
        Quantified::new((self.path.clone(), self.scope), (self.shape, member_scope), predicate, negated)
            .into()
    }
}

pub(crate) fn labels(path: &[&'static PropertyMeta]) -> String {
    path.iter().map(|property| property.label.as_str()).collect::<Vec<_>>().join(".")
}

fn uncounted(why: &str) -> String {
    format!(
        "The where_() before size() would be lost. {why} To count some of them, select the filtered path and \
         count the result, or ask from the other side with a count() query."
    )
}

pub(crate) fn context_problem(what: &str) -> String {
    format!("A path that starts at a context is a value to compare with; it cannot be {what}.")
}

/// A literal property reached from the node of a query: text, a number, a boolean or a date.
///
/// `K` is the [kind](crate::expr::kind) of its values, `C` says [how many](Cardinality) there are,
/// and `V` is the Rust type a query answers for each. With one value it has all methods of an
/// [`Expr`].
#[must_use = "a property does nothing until a query uses it"]
pub struct Prop<K: Kind, C = One, V = <K as Kind>::Value> {
    pub(crate) trail: Trail,
    kind: PhantomData<fn() -> (K, C, V)>,
}

impl<K: Kind, C, V> Clone for Prop<K, C, V> {
    fn clone(&self) -> Self {
        Prop::new(self.trail.clone())
    }
}

impl<K: Kind, C, V> std::fmt::Debug for Prop<K, C, V> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Prop({})", self.trail.labels())
    }
}

impl<K: Kind, C, V> Prop<K, C, V> {
    pub(crate) fn new(trail: Trail) -> Self {
        Prop { trail, kind: PhantomData }
    }

    pub(crate) fn as_ast(&self) -> Ast {
        self.trail.to_ast()
    }
}

impl<K: Kind, C: Cardinality, V> Prop<K, C, V> {
    /// Reads only the values that meet a condition: `p.hobby().where_(|h| h.starts_with("C"))`.
    pub fn where_<T: Condition>(
        &self,
        condition: impl FnOnce(Prop<K, One, V>) -> T,
    ) -> Prop<K, C::OrNone, V> {
        let member = Prop::new(self.trail.member());
        Prop::new(self.trail.clone().filtered(inner_condition(|| condition(member).into_condition())))
    }
}

impl<K: Kind, V> Prop<K, Many, V> {
    /// Whether one of the values is this one.
    pub fn equals(&self, value: impl Operand<K>) -> Expr<Bool> {
        Expr::new(crate::expr::beside("=", self.as_ast(), value))
    }

    /// How many values there are.
    pub fn size(&self) -> Count {
        let trail = self.trail.clone().without_context("counted");
        Count::new(match trail.filter {
            Some(_) => trail.fail(uncounted("The values of a property are counted all together.")),
            None => trail,
        })
    }

    /// The lowest value.
    pub fn min(&self) -> Expr<K, V> {
        Expr::new(Ast::call(
            "min",
            [self.trail.clone().without_context("asked for its lowest value").to_ast()],
        ))
    }

    /// The highest value.
    pub fn max(&self) -> Expr<K, V> {
        Expr::new(Ast::call(
            "max",
            [self.trail.clone().without_context("asked for its highest value").to_ast()],
        ))
    }
}

/// A path with at most one value. The methods that need one are declared for several values too, so
/// that the compiler can say what to do instead.
#[diagnostic::on_unimplemented(
    message = "`{Self}` can have several values, and this method takes one",
    label = "the path reaches several values",
    note = "behind a relation, ask its nodes: `p.friends().some(|f| f.name().contains(\"x\"))`",
    note = "several values of one property can be compared with `equals`, which holds when one of them is equal"
)]
#[doc(hidden)]
pub trait SingleValue {}

macro_rules! needs_one_value {
    ($($name:ident($($arg:ident)?) -> $kind:ty;)*) => {
        #[doc(hidden)]
        impl<K: Kind, V> Prop<K, Many, V> {
            $(
                pub fn $name$(<$arg>)?(&self $(, _: $arg)?) -> Expr<$kind>
                where
                    Self: SingleValue,
                {
                    Expr::new(self.as_ast())
                }
            )*
        }
    };
}
needs_one_value! {
    not_equals(T) -> Bool; gt(T) -> Bool; gte(T) -> Bool; lt(T) -> Bool; lte(T) -> Bool;
    one_of(T) -> Bool; not_one_of(T) -> Bool; is_defined() -> Bool; is_not_defined() -> Bool;
    contains(T) -> Bool; starts_with(T) -> Bool; ends_with(T) -> Bool; matches(T) -> Bool;
    default_to(T) -> K; str() -> Text; strlen() -> Number; concat(T) -> Text;
    lcase() -> Text; ucase() -> Text; abs() -> Number; round() -> Number;
    year() -> Number; month() -> Number; day() -> Number;
}

/// How many values a property has. In a select it is the count of that property; in a condition
/// it is a number with all its methods.
#[derive(Clone, Debug)]
#[must_use = "a count does nothing until a query uses it"]
pub struct Count {
    pub(crate) trail: Trail,
    number: Expr<Number>,
}

impl Count {
    pub(crate) fn new(trail: Trail) -> Self {
        let number = Expr::new(Ast::call("count", [trail.to_ast()]));
        Count { trail, number }
    }
}

impl Deref for Count {
    type Target = Expr<Number>;
    fn deref(&self) -> &Expr<Number> {
        &self.number
    }
}

/// A condition on the members of a relation, made by `some`, `every` or `none`.
///
/// It combines with other conditions in either order; the wire has it first.
#[derive(Clone, Debug)]
#[must_use = "a condition does nothing until a query uses it"]
pub struct Exists {
    pub(crate) ast: Ast,
}

/// A node reached from the node of a query, read as the shape `S`.
///
/// Every shape has handles of its own with its properties as methods; they dereference to this
/// type, so its methods work on all of them. A property that hides a method here says so where it
/// is declared (`hides_method`); [`this`](Node::this) gets to the method.
#[must_use = "a node does nothing until a query uses it"]
pub struct Node<S, C = One> {
    pub(crate) trail: Trail,
    kind: PhantomData<fn() -> (S, C)>,
}

impl<S, C> Clone for Node<S, C> {
    fn clone(&self) -> Self {
        Node::new(self.trail.clone())
    }
}

impl<S, C> std::fmt::Debug for Node<S, C> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Node({})", self.trail.labels())
    }
}

impl<S, C> Node<S, C> {
    pub(crate) fn new(trail: Trail) -> Self {
        Node { trail, kind: PhantomData }
    }

    fn call(&self, name: &'static str, args: impl IntoIterator<Item = Ast>) -> Ast {
        let mut all = vec![self.trail.to_ast()];
        all.extend(args);
        Ast::call(name, all)
    }
}

impl<S: Shape, C: Cardinality> Node<S, C> {
    /// What a closure about one of the nodes gets.
    fn member(&self) -> S::Fields<S, One> {
        Handle::wrap(Node::new(self.trail.member()))
    }

    /// A condition on one of the nodes, and which node it is about.
    fn about_member<T: Condition>(&self, condition: impl FnOnce(S::Fields<S, One>) -> T) -> (Scope, Ast) {
        let member = self.trail.member();
        let scope = member.scope;
        (scope, inner_condition(|| condition(Handle::wrap(Node::new(member))).into_condition()))
    }

    /// The node itself, past any property that has the name of a method.
    pub fn this(&self) -> Node<S, C> {
        self.clone()
    }

    /// The `rdfs:label` every node can have.
    pub fn label(&self) -> Prop<Text, C> {
        Prop::new(self.trail.step(builtin::root_property("label"), builtin::root()))
    }

    /// The property with the label `type` that every shape has in core. It is here so that every
    /// query of core can be written; to read or compare the classes of a node, use
    /// [`types`](Self::types), which is `$type` on the wire.
    pub fn type_property(&self) -> Node<Resource, Many> {
        Node::new(self.trail.step(builtin::root_property("type"), builtin::root()))
    }

    /// The classes of the node: `p.types().equals(iri("https://example.org/Person"))`.
    pub fn types(&self) -> Node<Resource, Many> {
        Node::new(self.trail.step(builtin::types_property(), builtin::root()))
    }

    /// Reads the node as another shape: `p.pets().as_::<Dog>().guard_dog_level()`.
    ///
    /// Nothing says that the node has that shape, so what is read of it may be missing.
    pub fn as_<T: Shape>(&self) -> T::Fields<T, C::OrNone> {
        let mut trail = self.trail.clone();
        trail.shape = T::shape();
        Handle::wrap(Node::new(trail))
    }

    /// Selects properties of the node: `p.friends().select(|f| (f.name(), f.hobby()))`.
    ///
    /// The answer has a row per node, with its id and these fields.
    pub fn select<T: Selection>(
        &self,
        fields: impl FnOnce(S::Fields<S, One>) -> T,
    ) -> SubSelect<S, T::Row, C> {
        match one_deeper(|| fields(self.member()).into_fields(Seal)) {
            Some(fields) => SubSelect::new(self.trail.clone(), fields),
            None => SubSelect::failed(self.trail.clone(), sub_select_too_deep()),
        }
    }

    /// Selects every property of the node.
    pub fn select_all(&self) -> SubSelect<S, S::Row, C> {
        SubSelect::new(self.trail.clone(), every_property::<S>(self.trail.shape))
    }

    /// Selects what a component needs: the fields of a [`FieldSet`](crate::FieldSet) or of a select.
    pub fn preload_for<K: Card>(&self, card: &K) -> SubSelect<S, K::Row, C> {
        SubSelect::card(self.trail.clone().unfiltered("preload_for()"), card)
    }
}

impl<S: Shape, C: Single> Node<S, C> {
    /// Whether it is this node.
    pub fn equals(&self, node: impl Operand<crate::expr::kind::Ref>) -> Expr<Bool> {
        Expr::new(self.call("=", [node.into_ast()]))
    }

    /// Whether it is one of these nodes.
    pub fn one_of(&self, nodes: impl Operands<crate::expr::kind::Ref>) -> Expr<Bool> {
        Expr::new(self.call("in", nodes.into_asts()))
    }

    /// Whether it is none of these nodes.
    pub fn not_one_of(&self, nodes: impl Operands<crate::expr::kind::Ref>) -> Expr<Bool> {
        Expr::new(self.call("not-in", nodes.into_asts()))
    }

    /// Whether there is a node.
    pub fn is_defined(&self) -> Expr<Bool> {
        Expr::new(self.call("BOUND", []))
    }

    /// Whether there is no node.
    pub fn is_not_defined(&self) -> Expr<Bool> {
        Expr::new(self.call("BOUND", []).negated())
    }

    /// The IRI of the node as text.
    pub fn str(&self) -> Expr<Text> {
        Expr::new(self.call("STR", []))
    }

    /// Whether it has a name.
    pub fn is_iri(&self) -> Expr<Bool> {
        Expr::new(self.call("isIRI", []))
    }

    /// Whether it is a node without a name.
    pub fn is_blank(&self) -> Expr<Bool> {
        Expr::new(self.call("isBlank", []))
    }

    /// How many different nodes there are.
    pub fn count_distinct(&self) -> Expr<Number, Counted> {
        Expr::new(self.call("count", []))
    }
}

impl<S: Shape> Node<S, Many> {
    /// Whether one of the nodes is this one.
    pub fn equals(&self, node: impl Operand<crate::expr::kind::Ref>) -> Exists {
        let predicate = Ast::call("=", [Ast::Path(Vec::new(), Scope::INNERMOST), node.into_ast()]);
        Exists { ast: self.trail.quantified((Scope::INNERMOST, predicate), false) }
    }

    /// Holds when at least one of the nodes meets the condition.
    ///
    /// Paths on the wire start at the node the closure is about. A property of an outer node that is
    /// used inside is written the same way, so the store reads it off the inner node. A select writes
    /// that as core does; the condition of an update or a delete refuses it.
    pub fn some<T: Condition>(&self, condition: impl FnOnce(S::Fields<S, One>) -> T) -> Exists {
        Exists { ast: self.trail.quantified(self.about_member(condition), false) }
    }

    /// Holds when every node meets the condition, also when there is none.
    pub fn every<T: Condition>(&self, condition: impl FnOnce(S::Fields<S, One>) -> T) -> Exists {
        let (member, predicate) = self.about_member(condition);
        Exists { ast: self.trail.quantified((member, predicate.negated()), true) }
    }

    /// Holds when no node meets the condition.
    pub fn none<T: Condition>(&self, condition: impl FnOnce(S::Fields<S, One>) -> T) -> Exists {
        Exists { ast: self.trail.quantified(self.about_member(condition), true) }
    }

    /// How many nodes there are. Selected after a [`where_`](Self::where_) on the same relation it
    /// is the count of all of them, as core writes it.
    pub fn size(&self) -> Count {
        let trail = self.trail.clone().without_context("counted");
        let past = trail.filter.as_ref().is_some_and(|filter| filter.index + 1 != trail.path.len());
        Count::new(if past {
            trail.fail(uncounted("The nodes behind a filtered relation are counted all together."))
        } else {
            trail
        })
    }

    /// Goes on with the nodes that meet a condition:
    /// `p.friends().where_(|f| f.hobby().equals("Chess")).name()`. A path takes one filter.
    pub fn where_<T: Condition>(&self, condition: impl FnOnce(S::Fields<S, One>) -> T) -> S::Fields<S, Many> {
        let condition = inner_condition(|| condition(self.member()).into_condition());
        Handle::wrap(Node::new(self.trail.clone().filtered(condition)))
    }
}

/// A property whose value is one ordered list. It is read and written as a whole, so it can be
/// selected and set and has no methods to compare.
#[must_use = "a property does nothing until a query uses it"]
pub struct ListProp<T> {
    pub(crate) trail: Trail,
    kind: PhantomData<fn() -> T>,
}

impl<T> Clone for ListProp<T> {
    fn clone(&self) -> Self {
        ListProp::new(self.trail.clone())
    }
}

impl<T> std::fmt::Debug for ListProp<T> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "ListProp({})", self.trail.labels())
    }
}

impl<T> ListProp<T> {
    pub(crate) fn new(trail: Trail) -> Self {
        ListProp { trail, kind: PhantomData }
    }
}

/// A node that is known by name where the query runs, such as the user who asks.
///
/// Compare with it, or with one of its properties; read, update or delete it. The wire carries
/// its name, and the receiver fills in the node.
///
/// ```
/// # use linked_core::{prelude::*, Context};
/// # #[derive(Shape)]
/// # struct Person {
/// #     #[property(path = "https://example.org/name")] name: Option<String>,
/// #     #[property(path = "https://example.org/bestFriend")] best_friend: Option<Box<Person>>,
/// # }
/// let user = Person::context("user").with_value("https://example.org/moa");
/// let query = Person::select(|p| p.name()).where_(|p| p.best_friend().equals(&user) | p.name().equals(user.name()));
/// # query.to_json().unwrap();
/// ```
///
/// Of a path with several steps, `user.best_friend().name()`, the wire keeps the last one, so the
/// receiver reads `name` off the user. It looks the property up on the shape that the query is
/// about, not on that of the context: when the two shapes differ, it may refuse the query or read
/// another property. Compare with the context itself where that is possible.
///
/// A context that already has a value ([`with_value`](Context::with_value)) gives its IRI where
/// one node is read or updated, and its name everywhere else.
pub struct Context<S: Shape = Resource> {
    name: String,
    value: Option<Result<String, String>>,
    fields: S::Fields<S, One>,
}

impl<S: Shape> Clone for Context<S> {
    fn clone(&self) -> Self {
        Context { name: self.name.clone(), value: self.value.clone(), fields: self.fields.clone() }
    }
}

impl<S: Shape> std::fmt::Debug for Context<S> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Context").field("name", &self.name).field("value", &self.value).finish()
    }
}

impl<S: Shape> Context<S> {
    /// The context with this name.
    pub fn new(name: impl Into<String>) -> Self {
        Context::of(name.into(), None)
    }

    fn of(name: String, value: Option<Result<String, String>>) -> Self {
        let origin = Origin { name: name.clone(), value: value.clone() };
        let trail = Trail { context: Some(origin), ..Trail::subject(S::shape()) };
        Context { name, value, fields: Handle::wrap(Node::new(trail)) }
    }

    /// The same context, with the node it stands for now. `None` stands for no node.
    pub fn with_value(self, node: impl Into<NodeId>) -> Self {
        let value = match node.into().0 {
            IdSource::Nobody | IdSource::Context { value: None, .. } => None,
            source => Some(crate::select::read_id(source)),
        };
        Context::of(self.name, value)
    }

    pub(crate) fn marker(&self) -> Ast {
        match self.value.clone().transpose() {
            Ok(value) => Ast::Context { name: self.name.clone(), property: None, value },
            Err(problem) => Ast::Invalid(problem),
        }
    }
}

/// The properties of the node, to compare with: `f.name().equals(user.name())`. That needs a context
/// [with a value](Context::with_value).
impl<S: Shape> Deref for Context<S> {
    type Target = S::Fields<S, One>;
    fn deref(&self) -> &Self::Target {
        &self.fields
    }
}

impl<S: Shape> From<&Context<S>> for NodeId {
    fn from(context: &Context<S>) -> Self {
        NodeId(IdSource::Context { name: context.name.clone(), value: context.value.clone() })
    }
}

impl<S: Shape> From<Context<S>> for NodeId {
    fn from(context: Context<S>) -> Self {
        (&context).into()
    }
}

impl<S: Shape> NodeIds for &Context<S> {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        vec![self.into()]
    }
}

impl<S: Shape> NodeIds for Context<S> {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        vec![self.into()]
    }
}

/// The shape that the declaration of a relation gives its members: the shape of its values, or the
/// shape for its class. Nothing when it names neither, or no shape is for the class.
pub(crate) fn member_shape(property: &'static PropertyMeta) -> Result<Option<&'static ShapeMeta>, String> {
    match (property.value_shape(), property.class()) {
        (Some(shape), _) => Ok(Some(shape)),
        (None, Some(class)) => registry::shape_of_class(property, class),
        // What a node is an instance of is read as nodes of the root shape.
        (None, None) => Ok((property.label() == "$type").then(builtin::root)),
    }
}
