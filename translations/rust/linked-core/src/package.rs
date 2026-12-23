const DEFAULT_BASE: &str = "https://linked.cm/";

/// The package a shape belongs to. Its name decides the IRIs of its shapes.
///
/// A shape uses the name of its cargo package unless it says otherwise. To give all shapes of a
/// project one other name or a root of their own, declare a constant and name it:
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
