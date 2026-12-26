use std::collections::BTreeSet;

use crate::ast::Scope;
use crate::builtin;
use crate::depth::one_deeper;
use crate::encode::Encoder;
use crate::error::{Error, ErrorKind, Result};
use crate::handle::{Node, One, PathFilter, Trail};
use crate::json::{Json, Object};
use crate::meta::{PropertyMeta, ShapeMeta};
use crate::registry::RuntimeShape;
use crate::seal::Seal;
use crate::selection::{every_property, sub_select_too_deep, Fields, Item, RawField, Selection};
use crate::shape::{Handle, Shape};
use crate::Value;

/// A selection to use in several queries: made once, combined and passed around.
///
/// ```
/// use linked_core::{prelude::*, FieldSet};
/// # #[derive(Shape)]
/// # struct Person {
/// #     #[property(path = "https://example.org/name")] name: Option<String>,
/// #     #[property(path = "https://example.org/hobby")] hobby: Option<String>,
/// #     #[property(path = "https://example.org/friends")] friends: Vec<Person>,
/// # }
/// let card = Person::fields(|p| (p.name(), p.friends().size().named("friendCount")));
/// let page = card.add(["hobby"]);
/// let query = Person::query().select_fields(&page).preload(|p| p.friends(), &card);
/// # query.to_json().unwrap();
/// ```
///
/// A query answers `R` for it. A set made by a closure answers as a select with that closure does.
/// The others are not known to the compiler: they answer an object with the names of the fields, as
/// JSON.
#[must_use = "a set of fields does nothing until a query selects it"]
pub struct FieldSet<R = Value> {
    shape: &'static ShapeMeta,
    fields: Result<Fields<R>, String>,
}

impl<R> Clone for FieldSet<R> {
    fn clone(&self) -> Self {
        FieldSet { shape: self.shape, fields: self.fields.clone() }
    }
}

impl<R> std::fmt::Debug for FieldSet<R> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        crate::encode::debug(f, "FieldSet", self.write())
    }
}

/// Sets that are made by name.
impl FieldSet {
    fn new(shape: &'static ShapeMeta, fields: Result<Vec<RawField>, String>) -> Self {
        FieldSet { shape, fields: fields.map(Fields::by_name) }
    }

    /// Fields by name, dots between the steps:
    /// `FieldSet::labels::<Person>(["name", "friends.name"])`.
    pub fn labels<S: Shape>(items: impl FieldItems) -> Self {
        FieldSet::new(S::shape(), items.resolve(Seal, S::shape()).map(|fields| fields.list))
    }

    /// Fields by name of a shape that is only [known at run time](crate::dynamic).
    pub fn labels_of(shape: impl RuntimeShape, items: impl FieldItems) -> Self {
        match shape.runtime_shape(Seal, None) {
            Ok(shape) => FieldSet::new(shape, items.resolve(Seal, shape).map(|fields| fields.list)),
            Err(problem) => FieldSet::new(builtin::root(), Err(problem)),
        }
    }

    /// Every property of the shape. It answers what `Person::select_all()` answers.
    pub fn all<S: Shape>() -> FieldSet<S::Row> {
        FieldSet { shape: S::shape(), fields: Ok(every_property::<S>(S::shape())) }
    }

    /// Every property of the shape and, from depth 2 on, of the shapes it points to. A shape is
    /// written out once, so this ends for shapes that point to each other.
    pub fn all_to_depth<S: Shape>(depth: u32) -> Self {
        if depth == 0 {
            let problem = "all_to_depth() takes a depth of 1 or more.".to_owned();
            return FieldSet::new(S::shape(), Err(problem));
        }
        let mut seen = BTreeSet::from([S::shape().id()]);
        FieldSet::new(S::shape(), Ok(every(S::shape(), depth, &mut seen)))
    }

    /// The fields of several sets in one, as [`add`](FieldSet::add) does it. All of them must be of
    /// one shape.
    pub fn merge<'a, R: 'a>(sets: impl IntoIterator<Item = &'a FieldSet<R>>) -> Self {
        let mut sets = sets.into_iter();
        let Some(first) = sets.next() else {
            return FieldSet::new(
                builtin::root(),
                Err("merge() needs at least one set of fields.".to_owned()),
            );
        };
        let merged =
            std::iter::once(first).chain(sets).try_fold(Vec::<RawField>::new(), |mut merged, set| {
                if set.shape.id() != first.shape.id() {
                    return Err(format!(
                        "Sets of fields of different shapes cannot be merged: '{}' and '{}'.",
                        first.shape.name(),
                        set.shape.name()
                    ));
                }
                merged.extend(set.checked()?.list.iter().cloned());
                Ok(merged)
            });
        let merged = merged.map(|merged| combined(merged, first.shape));
        FieldSet::new(first.shape, merged)
    }
}

impl<R> FieldSet<R> {
    pub(crate) fn of<S: Shape, T: Selection<Row = R>>(fields: impl FnOnce(S::Fields<S, One>) -> T) -> Self
    where
        R: 'static,
    {
        let node = Trail::subject(S::shape());
        let scope = node.scope;
        let select = || fields(Handle::wrap(Node::new(node))).into_fields(Seal).said_by(scope);
        let fields = one_deeper(select).ok_or_else(sub_select_too_deep);
        FieldSet { shape: S::shape(), fields }
    }

    /// The same fields, answered as an object with their names, as JSON.
    pub fn untyped(&self) -> FieldSet {
        FieldSet::new(self.shape, self.checked().map(|fields| fields.list.clone()))
    }

    fn with(
        &self,
        items: impl FieldItems,
        combine: impl FnOnce(&[RawField], Vec<RawField>) -> Vec<RawField>,
    ) -> FieldSet {
        let fields = self.checked().and_then(|known| {
            let fields = items.resolve(Seal, self.shape)?;
            Ok(combine(&known.list, fields.list))
        });
        FieldSet::new(self.shape, fields)
    }

    /// The set with these fields added. A field that it has already is left out, and two sub-selects
    /// of the same nodes become one with the fields of both.
    pub fn add(&self, items: impl FieldItems) -> FieldSet {
        self.with(items, |known, fields| combined(known.iter().cloned().chain(fields), self.shape))
    }

    /// A set with these fields instead.
    pub fn set<T: FieldItems>(&self, items: T) -> FieldSet<T::Row> {
        let fields = self.checked().and_then(|_| items.resolve(Seal, self.shape));
        FieldSet { shape: self.shape, fields }
    }

    fn keep(&self, keep: impl Fn(Option<&str>) -> bool) -> FieldSet {
        let kept = |field: &&RawField| keep(field.segments().last().map(|property| property.label()));
        let fields = self.checked().map(|known| known.list.iter().filter(kept).cloned().collect());
        FieldSet::new(self.shape, fields)
    }

    /// The set without the fields whose path ends in one of these labels.
    pub fn remove<'a>(&self, labels: impl IntoIterator<Item = &'a str>) -> FieldSet {
        let labels: BTreeSet<_> = labels.into_iter().collect();
        self.keep(|label| !label.is_some_and(|label| labels.contains(label)))
    }

    /// Only the fields whose path ends in one of these labels, in the order of the set.
    pub fn pick<'a>(&self, labels: impl IntoIterator<Item = &'a str>) -> FieldSet {
        let labels: BTreeSet<_> = labels.into_iter().collect();
        self.keep(|label| label.is_some_and(|label| labels.contains(label)))
    }

    pub(crate) fn shape(&self) -> &'static ShapeMeta {
        self.shape
    }

    pub(crate) fn checked(&self) -> Result<&Fields<R>, String> {
        self.fields.as_ref().map_err(String::clone)
    }

    /// The set by itself as DSL-JSON: its shape and its fields.
    pub fn to_json(&self) -> Result<String, Error> {
        self.write().map(|json| json.to_text())
    }

    fn write(&self) -> Result<Json> {
        self.shape.check()?;
        let mut encoder = Encoder::about(Scope::INNERMOST, self.shape);
        let fields = self.checked().map_err(|problem| Error::new(ErrorKind::Query, problem))?;
        let mut out = Object::new();
        out.put("shape", Json::string(self.shape.id()));
        out.put("fields", encoder.fields(&fields.list));
        encoder.finish()?;
        Ok(out.into_json())
    }
}

/// Every field once. Two sub-selects of the same nodes become one with the fields of both.
fn combined(fields: impl IntoIterator<Item = RawField>, shape: &'static ShapeMeta) -> Vec<RawField> {
    let mut known: Vec<(String, RawField)> = Vec::new();
    for field in fields {
        let key = field.but_for_nested(shape);
        let Some((_, first)) = known.iter_mut().find(|(other, _)| *other == key) else {
            known.push((key, field));
            continue;
        };
        first.scopes.extend(field.scopes);
        match (&mut first.item, field.item) {
            (Item::Sub(trail, first), Item::Sub(_, second)) => {
                let shape = first.shape;
                if !first.combine(second, |fields| combined(fields, shape)) {
                    *trail = trail.clone().fail(format!(
                        "Two sub-selects of '{}' differ in limit, offset or order, and a set of fields holds one of \
                         them: name them apart.",
                        trail.labels()
                    ));
                }
            }
            (first @ Item::Path(_), sub @ Item::Sub(..)) => *first = sub,
            _ => {}
        }
    }
    known.into_iter().map(|(_, field)| field).collect()
}

fn every(shape: &'static ShapeMeta, depth: u32, seen: &mut BTreeSet<&'static str>) -> Vec<RawField> {
    let mut fields = Vec::new();
    for property in shape.all_properties() {
        let nested = property.value_shape().filter(|nested| depth > 1 && seen.insert(nested.id()));
        fields.push(match nested.map(|nested| (nested, every(nested, depth - 1, seen))) {
            Some((nested, inner)) if !inner.is_empty() => RawField::sub(property, nested, inner),
            _ => RawField::property(property),
        });
    }
    fields
}

impl RawField {
    /// What tells it from other fields: all that is written of it but the fields nested in it.
    fn but_for_nested(&self, shape: &'static ShapeMeta) -> String {
        let mut own = self.clone();
        let nested = match &self.item {
            Item::Sub(trail, sub) => {
                own.item = Item::Path(trail.clone());
                Some(sub.shape.id())
            }
            Item::Path(trail) => {
                trail.path.last().and_then(|property| property.value_shape()).map(|shape| shape.id())
            }
            _ => None,
        };
        let mut encoder = Encoder::about(Scope::INNERMOST, shape);
        let written = encoder.field(&own).to_text();
        // What cannot be written is told when the set is, and is no reason to leave a field out.
        format!("{written} {nested:?} {:?}", encoder.finish())
    }

    fn path_text(&self) -> String {
        crate::handle::labels(self.segments())
    }
}

/// One item of a selection by name: a path as a string, a [`FieldSet`], or fields
/// [`nested`](crate::nested) under a relation.
pub trait FieldItem {
    #[doc(hidden)]
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<RawField>, String>;
}

/// A selection by name: one [`FieldItem`], or an array, a `Vec`, a slice or a tuple of them.
#[diagnostic::on_unimplemented(
    message = "`{Self}` does not name fields",
    label = "expected names such as `[\"name\", \"friends.name\"]`, or a `FieldSet`"
)]
pub trait FieldItems {
    /// What a query answers for one node.
    type Row: Send + 'static;
    #[doc(hidden)]
    fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Fields<Self::Row>, String>;
}

impl FieldItem for &str {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<RawField>, String> {
        Ok(vec![RawField::path(walk(shape, self)?)])
    }
}
impl FieldItem for String {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<RawField>, String> {
        self.as_str().resolve_item(Seal, shape)
    }
}
impl FieldItem for &String {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<RawField>, String> {
        self.as_str().resolve_item(Seal, shape)
    }
}
impl<R> FieldItem for &FieldSet<R> {
    fn resolve_item(self, _: Seal, _: &'static ShapeMeta) -> Result<Vec<RawField>, String> {
        self.checked().map(|fields| fields.list.clone())
    }
}
impl<R> FieldItem for FieldSet<R> {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<RawField>, String> {
        (&self).resolve_item(Seal, shape)
    }
}

/// Fields under a relation, by name. Made by [`nested`].
#[derive(Clone, Debug)]
pub struct Nested<'a, T> {
    relation: &'a str,
    items: T,
}

/// Puts fields under a relation in a selection by name: `nested("friends", ["name", "hobby"])` is
/// `"friends.name"` and `"friends.hobby"`. A [`FieldSet`] can hold more than
/// paths; what has no place under a relation is refused.
pub fn nested<T: FieldItems>(relation: &str, items: T) -> Nested<'_, T> {
    Nested { relation, items }
}

impl<T: FieldItems> FieldItem for Nested<'_, T> {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<RawField>, String> {
        let base = walk(shape, self.relation)?;
        let inner = base.last().and_then(|property| property.value_shape()).ok_or_else(|| {
            format!(
                "Property '{}' has no shape for its values; name its fields through a cast.",
                self.relation
            )
        })?;
        let fields = self.items.resolve(Seal, inner)?.list;
        let nest = |field: RawField| {
            let lost = |what: &str| {
                Err(format!(
                    "nested() takes paths, and would lose {what} on '{}'. Use a sub-select in a closure: \
                     `p.{}().select(…)`.",
                    field.path_text(),
                    self.relation
                ))
            };
            if field.segments().first().is_some_and(|step| builtin::is_match(step)) {
                return lost("the matches");
            }
            let Item::Path(trail) = &field.item else { return lost("a computed value, count or sub-select") };
            if field.name.is_some() {
                return lost("the name");
            }
            let filter = match &trail.filter {
                Some(filter) if filter.index + 1 != trail.path.len() => {
                    return lost("the place of the filter");
                }
                Some(filter) => Some(std::sync::Arc::new(PathFilter {
                    index: filter.index + base.len(),
                    scope: filter.scope,
                    shape: filter.shape,
                    condition: filter.condition.clone(),
                })),
                None => None,
            };
            let shared = trail.shared.clone();
            let path = base.iter().chain(&trail.path).copied().collect();
            Ok(RawField::new(Item::Path(Trail { filter, shared, ..Trail::by_name(path) })))
        };
        fields.into_iter().map(nest).collect()
    }
}

/// A path in a selection by name whose end has a name too. Made by [`shared`].
#[derive(Clone, Copy, Debug)]
pub struct Shared<'a> {
    path: &'a str,
    name: &'a str,
}

/// Names the node or value that a path ends at, in a selection by name, as
/// [`shared_as`](crate::Prop::shared_as) does in a closure:
/// `Person::query().select_fields([shared("bestFriend.hobby", "hobby"), shared("hobby", "hobby")])`.
pub fn shared<'a>(path: &'a str, name: &'a str) -> Shared<'a> {
    Shared { path, name }
}

impl FieldItem for Shared<'_> {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<RawField>, String> {
        let trail = Trail::by_name(walk(shape, self.path)?).shared_as(self.name.to_owned());
        Ok(vec![RawField::new(Item::Path(trail))])
    }
}

macro_rules! items {
    ($([$($generics:tt)*] $type:ty;)*) => {$(
        impl<$($generics)*> FieldItems for $type {
            type Row = Value;
            fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Fields<Value>, String> {
                self.resolve_item(Seal, shape).map(Fields::by_name)
            }
        }
    )*};
}
items!([] &str; [] String; [] &String; [] Shared<'_>; [T: FieldItems] Nested<'_, T>;);

impl<R: Send + 'static> FieldItems for &FieldSet<R> {
    type Row = R;
    fn resolve(self, _: Seal, _: &'static ShapeMeta) -> Result<Fields<R>, String> {
        self.checked().cloned()
    }
}
impl<R: Send + 'static> FieldItems for FieldSet<R> {
    type Row = R;
    fn resolve(self, _: Seal, _: &'static ShapeMeta) -> Result<Fields<R>, String> {
        self.fields
    }
}

impl<T: FieldItem> FieldItems for Vec<T> {
    type Row = Value;
    fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Fields<Value>, String> {
        let fields: Result<Vec<_>, _> = self.into_iter().map(|item| item.resolve_item(Seal, shape)).collect();
        Ok(Fields::by_name(fields?.concat()))
    }
}
impl<T: FieldItem, const N: usize> FieldItems for [T; N] {
    type Row = Value;
    fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Fields<Value>, String> {
        Vec::from(self).resolve(Seal, shape)
    }
}
impl<T: FieldItem + Clone> FieldItems for &[T] {
    type Row = Value;
    fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Fields<Value>, String> {
        self.to_vec().resolve(Seal, shape)
    }
}
macro_rules! item_tuples {
    ($(($($name:ident)*))*) => {$(
        impl<$($name: FieldItem),*> FieldItems for ($($name,)*) {
            type Row = Value;
            fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Fields<Value>, String> {
                #[allow(non_snake_case)]
                let ($($name,)*) = self;
                Ok(Fields::by_name([$($name.resolve_item(Seal, shape)?),*].concat()))
            }
        }
    )*};
}
item_tuples!((A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)(A B C D E F G H));

/// The properties a dotted path of labels names.
pub(crate) fn walk(shape: &'static ShapeMeta, path: &str) -> Result<Vec<&'static PropertyMeta>, String> {
    let mut current = Some(shape);
    let mut segments: Vec<&'static PropertyMeta> = Vec::new();
    for label in path.split('.') {
        let Some(shape) = current else {
            let last = segments.last().map_or("", |property| property.label());
            return Err(format!(
                "Property '{last}' has no shape for its values; the path '{path}' cannot go on from it."
            ));
        };
        let property = shape.query_property(label).ok_or_else(|| {
            format!("Property '{label}' not found on shape '{}' while resolving path '{path}'.", shape.name())
        })?;
        segments.push(property);
        current = property.value_shape();
    }
    Ok(segments)
}
