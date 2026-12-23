//! `#[derive(Shape)]` for the crate `linked-core`. Depend on that crate; it exports the derive.

mod attributes;
mod expand;
mod methods;
mod path;

use proc_macro::TokenStream;
use syn::{parse_macro_input, DeriveInput};

/// Declares a struct as a shape: a description of nodes that queries are written against.
///
/// Every field with `#[property(…)]` is a property, and the type of the field says what it holds
/// and how often. `Option<T>` is at most one value, `Vec<T>` any number, `T` exactly one, and
/// `List<T>` one ordered list. A relation is a field whose type is another shape, or `Resource`
/// for any node. A shape that holds itself needs a box, as every Rust type does:
/// `Option<Box<Person>>`.
///
/// A query sees the property under the name of the field; on the wire it has a label, which is
/// the name in camel case (`birth_date` is `birthDate`) unless `label` gives another.
///
/// # On the struct: `#[shape(…)]`
///
/// | Key | Meaning |
/// | --- | --- |
/// | `target_class = "…"` | the class of the nodes |
/// | `extends = Person` | takes over the properties of another shape |
/// | `name = "…"` | the name of the shape, when it is not the name of the struct |
/// | `package = …` | a package name or a `Package`; the cargo package unless given |
/// | `description = "…"` | what the shape is about |
/// | `closed`, `ignored_properties = ["…"]` | no other properties, but for these |
/// | `dependent` | the nodes live and die with the node that contains them |
/// | `shared_target_class` | other shapes describe the same class on purpose |
/// | `crate = path::to` | where `linked_core` is, when it was renamed |
///
/// # On a field: `#[property(…)]`
///
/// | Key | Meaning |
/// | --- | --- |
/// | `path = …` | required: an IRI, a prefixed name, a SPARQL path, or an expression, for example with the functions of `linked_core::path` |
/// | `label = "…"` | the name on the wire |
/// | `name = "…"`, `description = "…"` | for people |
/// | `required`, `min_count = 1`, `max_count = 5` | how many values |
/// | `datatype = …` | the datatype of literals, such as `xsd::LONG` |
/// | `class = "…"` | the class of the nodes of a relation without a shape |
/// | `node_kind = IriOrLiteral` | a variant of `NodeKind` |
/// | `contains` | the node owns the values |
/// | `one_of = ["a", "b"]`, `has_value = …`, `default = …` | constants |
/// | `pattern = "…"`, `pattern_flags = "i"` | a regular expression of ECMAScript, written plainly: `^a/b$` |
/// | `min_length`, `max_length`, `min_inclusive`, `max_inclusive`, `min_exclusive`, `max_exclusive` | limits |
/// | `equals`, `disjoint`, `less_than`, `less_than_or_equals` | another property, by IRI |
/// | `order`, `group`, `display_rank`, `display_hidden`, `sort_by` | how it is shown |
/// | `deactivated` | declared and not checked |
/// | `hides_method` | the field has the name of a method of a node on purpose; the method is `p.this().count()` |
/// | `disallow` | the shape does without this inherited property (a `Vec` that no `max_count` limits is kept: give the inherited one a `max_count`) |
///
/// Write the IRIs of paths in full. A prefixed name stays as it is written, so a shape with
/// `path = "ex:name"` that is synced to a store matches no data.
///
/// A property that is declared again in an extending shape takes nothing over from the inherited
/// one: repeat the pattern, lengths, ranges and `one_of` that should still hold.
///
/// A field with the name of a method of a node, such as `count`, would take the place of that
/// method, so it is refused: rename the field and keep the label, or say `hides_method`.
///
/// # What it writes
///
/// For `Person` a type `PersonFields`, the handle that the closures of queries get, with a method
/// per property; and implementations of `Shape`, `ValueType`, `Queries` and `Mutations`.
#[proc_macro_derive(Shape, attributes(shape, property))]
pub fn derive_shape(input: TokenStream) -> TokenStream {
    let input = parse_macro_input!(input as DeriveInput);
    expand::shape(&input).unwrap_or_else(syn::Error::into_compile_error).into()
}
