use std::collections::BTreeSet;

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

    /// The fields of several sets in one; a path that is there already is left out. All of them
    /// must be of one shape.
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
                let key = |field: &RawField| (field.path_text(), matches!(field.item, Item::Count(_)));
                for field in &set.checked()?.list {
                    if !merged.iter().any(|known| key(known) == key(field)) {
                        merged.push(field.clone());
                    } else if let Some(problem) = lost(&merged, field, first.shape) {
                        return Err(problem);
                    }
                }
                Ok(merged)
            });
        FieldSet::new(first.shape, merged)
    }
}

impl<R> FieldSet<R> {
    pub(crate) fn of<S: Shape, T: Selection<Row = R>>(fields: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        let node = Handle::wrap(Node::new(Trail::subject(S::shape())));
        let fields = one_deeper(|| fields(node).into_fields(Seal)).ok_or_else(sub_select_too_deep);
        FieldSet { shape: S::shape(), fields }
    }

    /// The same fields, answered as an object with their names, as JSON.
    pub fn untyped(&self) -> FieldSet {
        FieldSet::new(self.shape, self.checked().map(|fields| fields.list.clone()))
    }

    fn with(
        &self,
        items: impl FieldItems,
        combine: impl FnOnce(&[RawField], Vec<RawField>) -> Result<Vec<RawField>, String>,
    ) -> FieldSet {
        let fields = self.checked().and_then(|known| {
            let fields = items.resolve(Seal, self.shape)?;
            combine(&known.list, fields.list)
        });
        FieldSet::new(self.shape, fields)
    }

    /// The set with these fields added, but for paths it has already.
    pub fn add(&self, items: impl FieldItems) -> FieldSet {
        self.with(items, |known, fields| {
            let paths: BTreeSet<_> = known.iter().map(RawField::path_text).collect();
            let mut all = known.to_vec();
            for field in fields {
                if !paths.contains(&field.path_text()) {
                    all.push(field);
                } else if let Some(problem) = lost(known, &field, self.shape) {
                    return Err(problem);
                }
            }
            Ok(all)
        })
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
        let mut encoder = Encoder::default();
        let fields = self.checked().map_err(|problem| Error::new(ErrorKind::Query, problem))?;
        let mut out = Object::new();
        out.put("shape", Json::string(self.shape.id()));
        out.put("fields", encoder.fields(&fields.list, self.shape));
        encoder.finish()?;
        Ok(out.into_json())
    }
}

/// Sets tell fields apart by their paths. A computed value or a sub-select with the path of
/// another field would vanish, unless the set has that very field.
fn lost(known: &[RawField], field: &RawField, shape: &'static ShapeMeta) -> Option<String> {
    let what = match field.item {
        Item::Computed(_) => "computed value",
        Item::Sub(..) => "sub-select",
        Item::Count(_) => "filter before a count",
        Item::Path(_) => return None,
    };
    let counts = matches!(field.item, Item::Count(_));
    let json = |field: &RawField| {
        // Another name for the same count loses nothing.
        let field = RawField { name: field.name.clone().filter(|_| !counts), item: field.item.clone() };
        Encoder::default().fields(std::slice::from_ref(&field), shape).to_text()
    };
    let wanted = json(field);
    (!known.iter().any(|known| json(known) == wanted)).then(|| {
        format!("A set of fields has one {what} for each path, and this one would be lost: {wanted}. Select them together.")
    })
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
                    condition: filter.condition.clone(),
                })),
                None => None,
            };
            let path = base.iter().chain(&trail.path).copied().collect();
            Ok(RawField::new(Item::Path(Trail { path, filter, ..Trail::subject(builtin::root()) })))
        };
        fields.into_iter().map(nest).collect()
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
items!([] &str; [] String; [] &String; [T: FieldItems] Nested<'_, T>;);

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
