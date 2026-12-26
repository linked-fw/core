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
//! # fn main() -> Result<(), linked_core::Error> {
//! registry::register::<Person>()?;
//! // Pet came along, because a property of Person has it.
//! assert!(registry::shapes().iter().any(|shape| shape.name() == "Pet"));
//! # Ok(())
//! # }
//! ```
//!
//! Several shapes go in a tuple: `registry::register::<(Person, Invoice)>()?`.
//!
//! What needs registration: finding a shape by its IRI, listing and
//! [syncing](Registry::sync_shapes) shapes, and conditions on a relation that is declared with a
//! `class` and no shape, which are written as the shape for that class. A query never changes in
//! silence because of a shape that is missing here; it is refused.

use std::collections::BTreeSet;
use std::sync::{LazyLock, RwLock};

use crate::builtin;
use crate::catalog::Catalog;
use crate::error::{Error, ErrorKind};
use crate::handle::labels;
use crate::meta::{PropertyMeta, ShapeMeta};
use crate::seal::Seal;
use crate::shape::Shape;
use crate::shape_graphs::ShapeGraphSync;
use crate::sync::ShapeSync;

/// A list of shapes, in order of registration. It starts with the shapes of the library itself.
#[derive(Clone, Debug)]
pub struct Registry {
    shapes: Vec<&'static ShapeMeta>,
    /// Shapes that could not be added.
    problems: Vec<String>,
}

impl Default for Registry {
    fn default() -> Self {
        Registry::new()
    }
}

impl Registry {
    /// A registry with the shapes of the library itself.
    pub fn new() -> Self {
        Registry { shapes: builtin::shapes().to_vec(), problems: Vec::new() }
    }

    /// Adds these shapes and no others: `Registry::new().with::<(Person, Pet)>()`. Two different
    /// shapes with one IRI, and a shape that its [`check`](ShapeMeta::check) refuses, are an error of the
    /// sync or the Turtle that the registry is used for.
    pub fn with<T: Shapes>(mut self) -> Self {
        for shape in T::metas(Seal) {
            self.insert_or_note(shape);
        }
        self
    }

    /// Adds a shape at the end. It fails when another shape has its IRI, and when something is wrong with
    /// the declaration, such as a property that allows more than the one it overrides.
    pub fn add(&mut self, shape: &'static ShapeMeta) -> Result<(), Error> {
        self.insert(shape).or_else(|problems| Error::many(ErrorKind::Shape, problems))
    }

    /// The shapes of a catalog after these. They have IRIs of their own.
    pub(crate) fn with_all(mut self, shapes: &'static [ShapeMeta]) -> Self {
        self.shapes.extend(shapes);
        self
    }

    fn insert_or_note(&mut self, shape: &'static ShapeMeta) {
        for problem in self.insert(shape).err().into_iter().flatten() {
            // A shape has those of the shapes it extends too.
            if !self.problems.contains(&problem) {
                self.problems.push(problem);
            }
        }
    }

    fn insert(&mut self, shape: &'static ShapeMeta) -> Result<(), Vec<String>> {
        if let Some(catalog) = shape.catalog() {
            return Err(vec![format!("{} is of the {catalog:?} and cannot be registered.", shape.id())]);
        }
        let problems = shape.problems();
        if !problems.is_empty() {
            return Err(problems);
        }
        match self.shape(shape.id()) {
            Some(known) if std::ptr::eq(known, shape) => Ok(()),
            Some(known) => Err(vec![same_iri(shape.id(), known.declared_by, shape.declared_by)]),
            None => {
                self.shapes.push(shape);
                Ok(())
            }
        }
    }

    /// Whether every shape could be added.
    pub(crate) fn check(&self) -> Result<(), Error> {
        Error::many(ErrorKind::Shape, self.problems.clone())
    }

    /// Adds a shape after the shapes it extends, then the shapes of its properties, and so on.
    fn add_with_relatives(&mut self, shape: &'static ShapeMeta, seen: &mut BTreeSet<*const ShapeMeta>) {
        if !seen.insert(std::ptr::from_ref(shape)) {
            return;
        }
        if let Some(parent) = shape.parent() {
            self.add_with_relatives(parent, seen);
        }
        self.insert_or_note(shape);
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

    /// Prepares writing the shapes of every package to a named graph, which is how a store gets the
    /// shapes of a program. See [`ShapeGraphSync`].
    pub fn sync_shape_graphs(&self) -> ShapeGraphSync {
        ShapeGraphSync::new(self)
    }

    /// Prepares writing every shape that changed to the default graph of a store. See
    /// [`ShapeSync`].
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

/// One shape, or several in a tuple: what [`register`] and [`Registry::with`] take.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a shape or a tuple of shapes",
    label = "expected structs with `#[derive(Shape)]`, such as `(Person, Pet)`"
)]
pub trait Shapes {
    #[doc(hidden)]
    fn metas(_: Seal) -> Vec<&'static ShapeMeta>;
}

impl<S: Shape> Shapes for S {
    fn metas(_: Seal) -> Vec<&'static ShapeMeta> {
        vec![S::shape()]
    }
}

macro_rules! shape_tuples {
    ($(($($name:ident)*))*) => {$(
        impl<$($name: Shapes),*> Shapes for ($($name,)*) {
            fn metas(_: Seal) -> Vec<&'static ShapeMeta> {
                [$($name::metas(Seal)),*].concat()
            }
        }
    )*};
}
shape_tuples!((A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)(A B C D E F G H)
    (A B C D E F G H I)(A B C D E F G H I J)(A B C D E F G H I J K)(A B C D E F G H I J K L));

/// Registers a shape or a tuple of shapes, with the shapes they extend and the shapes of their
/// properties, and so on. Doing it twice changes nothing.
///
/// It fails, and registers nothing, when two different shapes have one IRI: two structs of one name
/// in one package. So it does when something is wrong with a declaration, such as a property that
/// allows more than the one it overrides.
pub fn register<T: Shapes>() -> Result<(), Error> {
    // Every declaration is evaluated before the lock is taken.
    let mut found = Registry { shapes: Vec::new(), problems: Vec::new() };
    let mut seen = BTreeSet::new();
    for shape in T::metas(Seal) {
        found.add_with_relatives(shape, &mut seen);
    }
    found.check()?;
    let mut shapes = SHAPES.write().unwrap_or_else(|poisoned| poisoned.into_inner());
    let mut next = shapes.clone();
    for shape in found.shapes {
        next.add(shape)?;
    }
    *shapes = next;
    Ok(())
}

pub(crate) fn same_iri(iri: &str, known: &str, other: &str) -> String {
    format!(
        "Two shapes have the IRI {iri}: {known} and {other}. Give one of them another `name` or `package` in \
         `#[shape(…)]`."
    )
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

/// A shape that is named while the program runs: by its IRI, when it is
/// [registered](crate::registry), or itself, such as one of a [`ShapeCatalog`](crate::ShapeCatalog).
pub trait RuntimeShape {
    /// The shape: an IRI is looked up in the catalog, if there is one.
    #[doc(hidden)]
    fn runtime_shape(self, _: Seal, catalog: Option<&'static Catalog>) -> Result<&'static ShapeMeta, String>;
}

impl RuntimeShape for &str {
    fn runtime_shape(self, _: Seal, catalog: Option<&'static Catalog>) -> Result<&'static ShapeMeta, String> {
        match catalog {
            Some(catalog) => catalog.require(self),
            None => require(self),
        }
    }
}

impl RuntimeShape for &String {
    fn runtime_shape(
        self,
        seal: Seal,
        catalog: Option<&'static Catalog>,
    ) -> Result<&'static ShapeMeta, String> {
        self.as_str().runtime_shape(seal, catalog)
    }
}

impl RuntimeShape for &'static ShapeMeta {
    fn runtime_shape(self, _: Seal, _: Option<&'static Catalog>) -> Result<&'static ShapeMeta, String> {
        Ok(self)
    }
}

/// Says that no shape of the program describes this class, so that a relation declared with it can
/// be used in conditions. Without this, such a condition is refused: the shape could have been
/// forgotten, and what is written depends on it.
pub fn class_without_shape(class: impl Into<String>) {
    WITHOUT_SHAPE.write().unwrap_or_else(|poisoned| poisoned.into_inner()).insert(class.into());
}

/// Tells of a cast to a shape for the class of the relation that is not registered: with it, another
/// shape could be the one for the class, and the cast would be written in another way.
pub(crate) fn forgotten(property: &PropertyMeta, cast: &ShapeMeta) -> Option<String> {
    let class = property.class().filter(|_| property.value_shape().is_none())?;
    let forgotten = property.owner().catalog().is_none()
        && cast.target_class().is_some_and(|target| target == class)
        && current().shape(cast.id()).is_none();
    forgotten.then(|| {
        format!(
            "The shape {} is not registered, though '{}' points to nodes of its class and the query casts to it: \
             register it at the start of the program with registry::register::<…>().",
            cast.name(),
            property.label()
        )
    })
}

/// The shape for the class of a relation: the most general one, and of unrelated ones the first by
/// IRI. Nothing for a class that has none. A cast in the query does not tell: the shape it names
/// can be another one for the class than the one core would take.
pub(crate) fn shape_of_class(
    property: &'static PropertyMeta,
    class: &str,
) -> Result<Option<&'static ShapeMeta>, String> {
    // A catalog is complete: what it lacks is not there.
    if let Some(catalog) = property.owner().catalog() {
        return Ok(catalog.registry().shapes_for_class(class).first().copied());
    }
    if let Some(shape) = current().shapes_for_class(class).first() {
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
