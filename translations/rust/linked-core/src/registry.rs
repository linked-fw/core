//! The shapes an application uses, by IRI.
//!
//! Queries on Rust types need no registration. Register shapes to look them up by IRI, to list
//! them, and to let the class of a relation without a shape find the shape for that class.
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

use std::collections::BTreeMap;
use std::sync::{LazyLock, RwLock};

use crate::builtin;
use crate::meta::ShapeMeta;
use crate::shape::Shape;

type Shapes = BTreeMap<&'static str, &'static ShapeMeta>;

/// The shapes of the library itself are always there.
static SHAPES: LazyLock<RwLock<Shapes>> = LazyLock::new(|| {
    let mut shapes = Shapes::new();
    for shape in builtin::shapes() {
        add(&mut shapes, shape);
    }
    RwLock::new(shapes)
});

fn read<T>(with: impl FnOnce(&Shapes) -> T) -> T {
    with(&SHAPES.read().unwrap_or_else(|poisoned| poisoned.into_inner()))
}

/// Registers a shape, with the shapes it extends and the shapes of its properties, and so on.
/// Doing it twice changes nothing.
pub fn register<S: Shape>() {
    // Every declaration is evaluated before the lock is taken.
    let mut found = Shapes::new();
    add(&mut found, S::shape());
    SHAPES.write().unwrap_or_else(|poisoned| poisoned.into_inner()).extend(found);
}

fn add(shapes: &mut Shapes, shape: &'static ShapeMeta) {
    let mut open = vec![shape];
    while let Some(shape) = open.pop() {
        if shapes.insert(shape.id(), shape).is_none() {
            open.extend(shape.parent());
            open.extend(shape.properties().iter().filter_map(|property| property.value_shape()));
        }
    }
}

/// The registered shape with this IRI.
pub fn shape(iri: &str) -> Option<&'static ShapeMeta> {
    read(|shapes| shapes.get(iri).copied())
}

/// Every registered shape, sorted by IRI, those of the library itself included; tell them apart
/// with [`ShapeMeta::is_built_in`].
pub fn shapes() -> Vec<&'static ShapeMeta> {
    read(|shapes| shapes.values().copied().collect())
}

pub(crate) fn require(iri: &str) -> Result<&'static ShapeMeta, String> {
    shape(iri).ok_or_else(|| format!("No shape is registered for \"{iri}\"."))
}

/// The registered shape for the instances of a class. When several describe it, the one that the
/// others extend is taken, and of unrelated ones the first by IRI.
pub fn shape_for_class(class: &str) -> Option<&'static ShapeMeta> {
    let candidates: Vec<_> =
        shapes().into_iter().filter(|shape| shape.target_class() == Some(class)).collect();
    let extends_another = |shape: &'static ShapeMeta| {
        candidates.iter().any(|other| other.id() != shape.id() && shape.is_a(other))
    };
    candidates.iter().copied().find(|shape| !extends_another(shape))
}
