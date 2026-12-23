//! The shapes an application uses: listed, and found by IRI, by class and by package.
//!
//! Rust runs nothing when a crate is imported, so a program registers its shapes, once, at its
//! start. The functions of this module work on the registry of the program; a [`Registry`] is a
//! value of its own, for a choice of shapes or for a test.
//!
//! ```
//! use linked_core::{prelude::*, registry};
//! # #[derive(Shape)]
//! # struct Person { #[property(path = "https://example.org/bestFriend")] best_friend: Option<Pet> }
//! # #[derive(Shape)]
//! # struct Pet { #[property(path = "https://example.org/name")] name: Option<String> }
//! registry::register::<Person>();
//! // Pet came along, because a property of Person has it.
//! assert!(registry::shapes().iter().any(|shape| shape.name() == "Pet"));
//! ```
//!
//! What needs registration: finding a shape by its IRI, listing and
//! [syncing](Registry::sync_shapes) shapes, and conditions on a relation that is declared with a
//! `class` and no shape, which are written as the shape for that class. A query never changes in
//! silence because of a shape that is missing here; it is refused.

use std::collections::BTreeSet;
use std::sync::{LazyLock, RwLock};

use crate::builtin;
use crate::handle::labels;
use crate::meta::{PropertyMeta, ShapeMeta};
use crate::shape::Shape;
use crate::sync::ShapeSync;

/// A list of shapes, in order of registration. It starts with the shapes of the library itself.
#[derive(Clone, Debug)]
pub struct Registry {
    shapes: Vec<&'static ShapeMeta>,
}

impl Default for Registry {
    fn default() -> Self {
        Registry::new()
    }
}

impl Registry {
    /// A registry with the shapes of the library itself.
    pub fn new() -> Self {
        Registry { shapes: builtin::shapes().to_vec() }
    }

    /// Adds this shape and no other: `Registry::new().with::<Person>().with::<Pet>()`.
    pub fn with<S: Shape>(mut self) -> Self {
        self.add(S::shape());
        self
    }

    /// Adds a shape at the end, or in the place of the one that has its IRI.
    pub fn add(&mut self, shape: &'static ShapeMeta) {
        match self.shapes.iter_mut().find(|known| known.id() == shape.id()) {
            Some(known) => *known = shape,
            None => self.shapes.push(shape),
        }
    }

    /// Adds a shape after the shapes it extends, then the shapes of its properties, and so on.
    fn add_with_relatives(&mut self, shape: &'static ShapeMeta, seen: &mut BTreeSet<&'static str>) {
        if !seen.insert(shape.id()) {
            return;
        }
        if let Some(parent) = shape.parent() {
            self.add_with_relatives(parent, seen);
        }
        self.add(shape);
        for value_shape in shape.properties().iter().filter_map(PropertyMeta::value_shape) {
            self.add_with_relatives(value_shape, seen);
        }
    }

    /// Every shape, in order of registration, those of the library itself first; tell them apart
    /// with [`ShapeMeta::is_built_in`].
    pub fn shapes(&self) -> &[&'static ShapeMeta] {
        &self.shapes
    }

    /// The shape with this IRI.
    pub fn shape(&self, iri: &str) -> Option<&'static ShapeMeta> {
        self.shapes.iter().copied().find(|shape| shape.id() == iri)
    }

    /// The shapes that extend a shape, however far: the nearest first. Every shape extends the
    /// root shape, and most do not say so; of the root this gives none.
    pub fn sub_shapes(&self, shape: &ShapeMeta) -> Vec<&'static ShapeMeta> {
        let mut found: Vec<&'static ShapeMeta> = Vec::new();
        let mut next = 0;
        let mut parent = shape.id().to_owned();
        loop {
            let direct = self.shapes.iter().filter(|shape| shape.extends_id() == Some(parent.as_str()));
            found.extend(direct);
            let Some(shape) = found.get(next) else { return found };
            parent = shape.id().to_owned();
            next += 1;
        }
    }

    /// The shapes for the instances of a class, sorted by IRI. A shape that extends another one
    /// for the class is left out.
    pub fn shapes_for_class(&self, class: &str) -> Vec<&'static ShapeMeta> {
        most_general(self.shapes.iter().copied().filter(|shape| shape.target_class() == Some(class)))
    }

    /// The names of the packages that have shapes, sorted.
    pub fn packages(&self) -> Vec<&'static str> {
        let mut names: Vec<_> = self.shapes.iter().filter_map(|shape| shape.published_in()).collect();
        names.sort_by(|a, b| utf16(a).cmp(utf16(b)));
        names.dedup();
        names
    }

    /// The shapes of a package, sorted by IRI. The library's own package has the shapes that the
    /// library itself declares, and no other that claims its name.
    pub fn package_shapes(&self, package: &str) -> Vec<&'static ShapeMeta> {
        sorted(self.shapes.iter().copied().filter(|shape| shape.published_in() == Some(package)))
    }

    /// Prepares writing every shape that changed to a store. See [`ShapeSync`].
    pub fn sync_shapes(&self) -> ShapeSync {
        ShapeSync::all(self)
    }

    /// Prepares writing one shape to a store, if it changed: the one with this IRI,
    /// `Person::shape().id()`.
    pub fn sync_shape(&self, iri: &str) -> ShapeSync {
        ShapeSync::one(self, iri)
    }
}

/// Text in the order in which JavaScript compares it, which is the order of the contract.
pub(crate) fn utf16(text: &str) -> impl Iterator<Item = u16> + '_ {
    text.encode_utf16()
}

fn sorted(shapes: impl Iterator<Item = &'static ShapeMeta>) -> Vec<&'static ShapeMeta> {
    let mut shapes: Vec<_> = shapes.collect();
    shapes.sort_by(|a, b| utf16(a.id()).cmp(utf16(b.id())));
    shapes
}

fn most_general(shapes: impl Iterator<Item = &'static ShapeMeta>) -> Vec<&'static ShapeMeta> {
    let shapes = sorted(shapes);
    let extends_another =
        |shape: &&'static ShapeMeta| shapes.iter().any(|other| shape.is_sub_shape_of(other));
    shapes.iter().copied().filter(|shape| !extends_another(shape)).collect()
}

static SHAPES: LazyLock<RwLock<Registry>> = LazyLock::new(Default::default);
static WITHOUT_SHAPE: LazyLock<RwLock<BTreeSet<String>>> = LazyLock::new(Default::default);

fn read<T>(with: impl FnOnce(&Registry) -> T) -> T {
    with(&SHAPES.read().unwrap_or_else(|poisoned| poisoned.into_inner()))
}

/// Registers a shape, with the shapes it extends and the shapes of its properties, and so on.
/// Doing it twice changes nothing.
pub fn register<S: Shape>() {
    // Every declaration is evaluated before the lock is taken.
    let mut found = Registry { shapes: Vec::new() };
    found.add_with_relatives(S::shape(), &mut BTreeSet::new());
    let mut shapes = SHAPES.write().unwrap_or_else(|poisoned| poisoned.into_inner());
    for shape in found.shapes {
        shapes.add(shape);
    }
}

/// The registry of the program as it is now.
pub fn current() -> Registry {
    read(Registry::clone)
}

/// The registered shape with this IRI.
pub fn shape(iri: &str) -> Option<&'static ShapeMeta> {
    read(|shapes| shapes.shape(iri))
}

/// Every registered shape: see [`Registry::shapes`].
pub fn shapes() -> Vec<&'static ShapeMeta> {
    current().shapes
}

pub(crate) fn require(iri: &str) -> Result<&'static ShapeMeta, String> {
    shape(iri).ok_or_else(|| {
        format!("No shape is registered for \"{iri}\": register it with registry::register::<…>().")
    })
}

/// Says that no shape of the program describes this class, so that a relation declared with it can
/// be used in conditions. Without this, such a condition is refused: the shape could have been
/// forgotten, and what is written depends on it.
pub fn class_without_shape(class: impl Into<String>) {
    WITHOUT_SHAPE.write().unwrap_or_else(|poisoned| poisoned.into_inner()).insert(class.into());
}

/// The shape for the class of a relation that is read as `read_as`: the most general one, and of
/// unrelated ones the first by IRI. Nothing for a class that has none.
pub(crate) fn shape_of_class(
    property: &'static PropertyMeta,
    class: &str,
    read_as: &'static ShapeMeta,
) -> Result<Option<&'static ShapeMeta>, String> {
    // A shape that a query names is known, registered or not.
    let named = read_as.lineage().filter(|shape| shape.target_class() == Some(class));
    let registered = current().shapes_for_class(class);
    if let Some(shape) = most_general(registered.into_iter().chain(named)).first() {
        return Ok(Some(shape));
    }
    let known = WITHOUT_SHAPE.read().unwrap_or_else(|poisoned| poisoned.into_inner()).contains(class);
    known.then_some(None).ok_or_else(|| {
        format!(
            "'{}' points to nodes of the class <{class}>, and no registered shape describes that class. What is \
             written depends on it: register the shape at the start of the program with \
             registry::register::<…>(), or say that there is none with registry::class_without_shape(\"{class}\").",
            labels(&[property])
        )
    })
}
