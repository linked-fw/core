const DEFAULT_BASE: &str = "https://linked.cm/";

/// The package a shape belongs to. Its name decides the IRIs of its shapes.
///
/// A shape or an ontology belongs to the package that [`package!`](crate::package!) names for the whole
/// crate, and to its cargo package without that. One declaration can say otherwise:
///
/// ```
/// use linked_core::{prelude::*, Package};
///
/// const ACME: Package = Package::new("acme.inventory").base_uri("https://acme.example.org/");
///
/// #[derive(Shape)]
/// #[shape(package = ACME)]
/// struct Part {
///     #[property(path = "https://example.org/sku")]
///     sku: Option<String>,
/// }
///
/// assert_eq!(Part::shape().id(), "https://acme.example.org/shape/acme-inventory/Part");
/// ```
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Package<'a> {
    name: &'a str,
    base: &'a str,
}

impl<'a> Package<'a> {
    /// A package under the shared root `https://linked.cm/`.
    pub const fn new(name: &'a str) -> Self {
        Package { name, base: DEFAULT_BASE }
    }

    /// The same package with IRIs under its own root, which ends in `/`.
    pub const fn base_uri(self, base: &'a str) -> Self {
        Package { name: self.name, base }
    }

    pub(crate) const fn base(&self) -> &'a str {
        self.base
    }

    /// The name as given.
    pub const fn name(&self) -> &'a str {
        self.name
    }

    /// The part of the IRIs that stands for the package: `@example/Field_Notes` → `field-notes`.
    pub fn slug(&self) -> String {
        slug(self.name)
    }

    /// The IRI of the package.
    pub fn iri(&self) -> String {
        format!("{}pkg/{}", self.base, self.slug())
    }

    /// The IRI of a shape of the package: `{base}shape/{package}/{name}`.
    pub fn shape_iri(&self, name: &str) -> String {
        format!("{}shape/{}/{}", self.base, self.slug(), name)
    }
}

/// Names the package that the shapes and ontologies of this crate belong to, when it is not the cargo
/// package. It stands once, in the root of the crate: `main.rs` or `lib.rs`.
///
/// Give it the name, or a [`Package`](crate::Package) with a root of its own for the IRIs. A single
/// declaration can still say otherwise, with `#[shape(package = …)]` or `#[ontology(package = …)]`.
///
/// ```
/// use linked_core::prelude::*;
///
/// linked_core::package!("acme-shop");
///
/// linked_core::ontology! {
///     mod shop = "https://acme.example.org/ont/" { Order, number }
/// }
///
/// #[derive(Shape)]
/// #[shape(target_class = shop::Order)]
/// struct Order {
///     #[property(path = shop::number)]
///     number: String,
/// }
///
/// # fn main() {
/// assert_eq!(Order::shape().id(), "https://linked.cm/shape/acme-shop/Order");
/// assert_eq!(shop::ONTOLOGY.package(), "acme-shop");
/// # }
/// ```
// The crate that names its package is the one that calls this.
#[allow(clippy::crate_in_macro_def)]
#[macro_export]
macro_rules! package {
    ($name:literal) => {
        $crate::package!($crate::Package::new($name));
    };
    ($package:expr) => {
        #[doc(hidden)]
        #[allow(dead_code)]
        const LINKED_PACKAGE: ::core::option::Option<$crate::Package<'static>> =
            ::core::option::Option::Some($package);
        // Elsewhere than in the root it would count for nothing.
        const _: ::core::option::Option<$crate::Package<'static>> = crate::LINKED_PACKAGE;
    };
}

/// What a declaration finds when its crate has no `package!`.
pub mod no_package {
    #[allow(missing_docs)]
    pub const LINKED_PACKAGE: Option<super::Package<'static>> = None;
}

/// The package of the crate, or the one of cargo.
pub const fn package(of_crate: Option<Package<'static>>, of_cargo: &'static str) -> Package<'static> {
    match of_crate {
        Some(package) => package,
        None => Package::new(of_cargo),
    }
}

impl<'a> From<&'a str> for Package<'a> {
    fn from(name: &'a str) -> Self {
        Package::new(name)
    }
}

fn slug(name: &str) -> String {
    let local = match name.strip_prefix('@').and_then(|scoped| scoped.split_once('/')) {
        Some((scope, local)) if !scope.is_empty() => local,
        _ => name,
    };
    let mut slug = String::new();
    for c in local.chars() {
        if c.is_ascii_alphanumeric() {
            slug.push(c.to_ascii_lowercase());
        } else if !slug.is_empty() && !slug.ends_with('-') {
            slug.push('-');
        }
    }
    slug.truncate(slug.trim_end_matches('-').len());
    slug
}
