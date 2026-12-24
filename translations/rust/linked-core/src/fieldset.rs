use std::collections::BTreeSet;

use crate::builtin;
use crate::depth::one_deeper;
use crate::encode::Encoder;
use crate::error::{Error, ErrorKind, Result};
use crate::handle::{Node, One, PathFilter, Trail};
use crate::json::{Json, Object};
use crate::meta::{PropertyMeta, ShapeMeta};
use crate::registry;
use crate::seal::Seal;
use crate::select::{sub_select_too_deep, Field, Item, Selection};
use crate::shape::{Handle, Shape};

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
/// let card = Person::fields(|p| (p.name(), p.friends().count().named("friendCount")));
/// let page = card.add(["hobby"]);
/// let query = Person::query().select_fields(&page).preload(|p| p.friends(), &card);
/// # query.to_json().unwrap();
/// ```
#[derive(Clone, Debug)]
#[must_use = "a set of fields does nothing until a query selects it"]
pub struct FieldSet {
    shape: &'static ShapeMeta,
    fields: Vec<Field>,
    problem: Option<String>,
}

impl FieldSet {
    fn new(shape: &'static ShapeMeta, fields: Result<Vec<Field>, String>) -> Self {
        match fields {
            Ok(fields) => FieldSet { shape, fields, problem: None },
            Err(problem) => FieldSet { shape, fields: Vec::new(), problem: Some(problem) },
        }
    }

    pub(crate) fn of<S: Shape, T: Selection>(fields: impl FnOnce(S::Fields<S, One>) -> T) -> Self {
        let node = Handle::wrap(Node::new(Trail::subject(S::shape())));
        let fields = one_deeper(|| fields(node).into_fields(Seal)).ok_or_else(sub_select_too_deep);
        FieldSet::new(S::shape(), fields)
    }

    /// Fields by name, dots between the steps:
    /// `FieldSet::labels::<Person>(["name", "friends.name"])`.
    pub fn labels<S: Shape>(items: impl FieldItems) -> Self {
        FieldSet::new(S::shape(), items.resolve(Seal, S::shape()))
    }

    /// Fields by name of a [registered](crate::registry) shape that is only known by its IRI.
    pub fn labels_of(shape: &str, items: impl FieldItems) -> Self {
        match registry::require(shape) {
            Ok(shape) => FieldSet::new(shape, items.resolve(Seal, shape)),
            Err(problem) => FieldSet::new(builtin::root(), Err(problem)),
        }
    }

    /// Every property of the shape.
    pub fn all<S: Shape>() -> Self {
        FieldSet::all_to_depth::<S>(1)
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
    pub fn merge<'a>(sets: impl IntoIterator<Item = &'a FieldSet>) -> Self {
        let mut sets = sets.into_iter();
        let Some(first) = sets.next() else {
            return FieldSet::new(
                builtin::root(),
                Err("merge() needs at least one set of fields.".to_owned()),
            );
        };
        let key = |field: &Field| (field.path_text(), matches!(field.item, Item::Count(_)));
        let mut merged = FieldSet { fields: Vec::new(), ..first.clone() };
        let mut seen = BTreeSet::new();
        for set in std::iter::once(first).chain(sets) {
            if set.shape.id() != first.shape.id() {
                merged.problem.get_or_insert(format!(
                    "Sets of fields of different shapes cannot be merged: '{}' and '{}'.",
                    first.shape.name(),
                    set.shape.name()
                ));
            }
            if merged.problem.is_none() {
                merged.problem.clone_from(&set.problem);
            }
            for field in &set.fields {
                if seen.insert(key(field)) {
                    merged.fields.push(field.clone());
                } else if let Some(problem) = lost(&merged.fields, field, first.shape) {
                    merged.problem.get_or_insert(problem);
                }
            }
        }
        merged
    }

    fn with(&self, items: impl FieldItems, combine: impl FnOnce(&[Field], Vec<Field>) -> Vec<Field>) -> Self {
        let mut set = self.clone();
        match items.resolve(Seal, self.shape) {
            Ok(fields) => set.fields = combine(&self.fields, fields),
            Err(problem) => {
                set.problem.get_or_insert(problem);
            }
        }
        set
    }

    /// The set with these fields added, but for paths it has already.
    pub fn add(&self, items: impl FieldItems) -> Self {
        let mut problem = None;
        let mut set = self.with(items, |known, fields| {
            let paths: BTreeSet<_> = known.iter().map(Field::path_text).collect();
            let mut all = known.to_vec();
            for field in fields {
                if !paths.contains(&field.path_text()) {
                    all.push(field);
                } else if problem.is_none() {
                    problem = lost(known, &field, self.shape);
                }
            }
            all
        });
        set.problem = set.problem.or(problem);
        set
    }

    /// A set with these fields instead.
    pub fn set(&self, items: impl FieldItems) -> Self {
        self.with(items, |_, fields| fields)
    }

    fn keep(&self, keep: impl Fn(Option<&str>) -> bool) -> Self {
        let mut set = self.clone();
        set.fields.retain(|field| keep(field.segments().last().map(|property| property.label())));
        set
    }

    /// The set without the fields whose path ends in one of these labels.
    pub fn remove<'a>(&self, labels: impl IntoIterator<Item = &'a str>) -> Self {
        let labels: BTreeSet<_> = labels.into_iter().collect();
        self.keep(|label| !label.is_some_and(|label| labels.contains(label)))
    }

    /// Only the fields whose path ends in one of these labels, in the order of the set.
    pub fn pick<'a>(&self, labels: impl IntoIterator<Item = &'a str>) -> Self {
        let labels: BTreeSet<_> = labels.into_iter().collect();
        self.keep(|label| label.is_some_and(|label| labels.contains(label)))
    }

    pub(crate) fn shape(&self) -> &'static ShapeMeta {
        self.shape
    }

    pub(crate) fn checked(&self) -> Result<&[Field], String> {
        match &self.problem {
            Some(problem) => Err(problem.clone()),
            None => Ok(&self.fields),
        }
    }

    /// The set by itself as DSL-JSON: its shape and its fields.
    pub fn to_json(&self) -> Result<String, Error> {
        self.shape.check()?;
        let mut encoder = Encoder::default();
        let fields = self.checked().map_err(|problem| Error::new(ErrorKind::Query, problem))?;
        let mut out = Object::new();
        out.put("shape", Json::string(self.shape.id()));
        out.put("fields", encoder.fields(fields, self.shape));
        encoder.finish()?;
        Ok(out.into_json().to_text())
    }
}

/// Sets tell fields apart by their paths. A computed value or a sub-select with the path of
/// another field would vanish, unless the set has that very field.
fn lost(known: &[Field], field: &Field, shape: &'static ShapeMeta) -> Option<String> {
    let what = match field.item {
        Item::Computed(_) => "computed value",
        Item::Sub(..) => "sub-select",
        Item::Path(_) | Item::Count(_) => return None,
    };
    let json = |field: &Field| Encoder::default().fields(std::slice::from_ref(field), shape).to_text();
    let wanted = json(field);
    (!known.iter().any(|known| json(known) == wanted)).then(|| {
        format!("A set of fields has one {what} for each path, and this one would be lost: {wanted}. Select them together.")
    })
}

fn every(shape: &'static ShapeMeta, depth: u32, seen: &mut BTreeSet<&'static str>) -> Vec<Field> {
    let mut fields = Vec::new();
    for property in shape.all_properties() {
        let nested = property.value_shape().filter(|nested| depth > 1 && seen.insert(nested.id()));
        fields.push(match nested.map(|nested| (nested, every(nested, depth - 1, seen))) {
            Some((nested, inner)) if !inner.is_empty() => Field::sub(property, nested, inner),
            _ => Field::property(property),
        });
    }
    fields
}

impl Field {
    fn path_text(&self) -> String {
        crate::handle::labels(self.segments())
    }
}

/// One item of a selection by name: a path as a string, a [`FieldSet`], or fields
/// [`nested`](crate::nested) under a relation.
pub trait FieldItem {
    #[doc(hidden)]
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String>;
}

/// A selection by name: one [`FieldItem`], or an array, a `Vec`, a slice or a tuple of them.
#[diagnostic::on_unimplemented(
    message = "`{Self}` does not name fields",
    label = "expected names such as `[\"name\", \"friends.name\"]`, or a `FieldSet`"
)]
pub trait FieldItems {
    #[doc(hidden)]
    fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String>;
}

impl FieldItem for &str {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
        Ok(vec![Field::path(walk(shape, self)?)])
    }
}
impl FieldItem for String {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
        self.as_str().resolve_item(Seal, shape)
    }
}
impl FieldItem for &String {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
        self.as_str().resolve_item(Seal, shape)
    }
}
impl FieldItem for &FieldSet {
    fn resolve_item(self, _: Seal, _: &'static ShapeMeta) -> Result<Vec<Field>, String> {
        self.checked().map(<[Field]>::to_vec)
    }
}
impl FieldItem for FieldSet {
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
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
    fn resolve_item(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
        let base = walk(shape, self.relation)?;
        let inner = base.last().and_then(|property| property.value_shape()).ok_or_else(|| {
            format!(
                "Property '{}' has no shape for its values; name its fields through a cast.",
                self.relation
            )
        })?;
        let fields = self.items.resolve(Seal, inner)?;
        let nest = |field: Field| {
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
            Ok(Field::new(Item::Path(Trail { path, filter, ..Trail::subject(builtin::root()) })))
        };
        fields.into_iter().map(nest).collect()
    }
}

macro_rules! items {
    ($([$($generics:tt)*] $type:ty;)*) => {$(
        impl<$($generics)*> FieldItems for $type {
            fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
                self.resolve_item(Seal, shape)
            }
        }
    )*};
}
items!([] &str; [] String; [] &String; [] FieldSet; [] &FieldSet; [T: FieldItems] Nested<'_, T>;);

impl<T: FieldItem> FieldItems for Vec<T> {
    fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
        let fields: Result<Vec<_>, _> = self.into_iter().map(|item| item.resolve_item(Seal, shape)).collect();
        Ok(fields?.concat())
    }
}
impl<T: FieldItem, const N: usize> FieldItems for [T; N] {
    fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
        Vec::from(self).resolve(Seal, shape)
    }
}
impl<T: FieldItem + Clone> FieldItems for &[T] {
    fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
        self.to_vec().resolve(Seal, shape)
    }
}
macro_rules! item_tuples {
    ($(($($name:ident)*))*) => {$(
        impl<$($name: FieldItem),*> FieldItems for ($($name,)*) {
            fn resolve(self, _: Seal, shape: &'static ShapeMeta) -> Result<Vec<Field>, String> {
                #[allow(non_snake_case)]
                let ($($name,)*) = self;
                Ok([$($name.resolve_item(Seal, shape)?),*].concat())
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
