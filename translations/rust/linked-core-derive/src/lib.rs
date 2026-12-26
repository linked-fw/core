//! `#[derive(Shape)]`, `#[derive(Literal)]` and `ontology!` for the crate `linked-core`. Depend on that crate; it exports
//! them.

mod attributes;
mod expand;
mod literal;
mod methods;
mod ontology;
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
/// | `target_class = schema::Person` | the class of the nodes |
/// | `extends = Person` | takes over the properties of another shape |
/// | `name = "…"` | the name of the shape, when it is not the name of the struct |
/// | `package = …` | a package name or a `Package`; that of the crate unless given, see `linked_core::package!` |
/// | `description = "…"` | what the shape is about |
/// | `closed`, `ignored_properties = [schema::url]` | no other properties, but for these |
/// | `dependent` | the nodes live and die with the node that contains them |
/// | `shared_target_class` | other shapes describe the same class on purpose |
/// | `crate = path::to` | where `linked_core` is, when it was renamed |
///
/// # On a field: `#[property(…)]`
///
/// | Key | Meaning |
/// | --- | --- |
/// | `path = schema::name` | required: a term, a list of terms that follow each other, an expression with the functions of `linked_core::path`, or a string with an IRI or a SPARQL path |
/// | `label = "…"` | the name on the wire |
/// | `name = "…"`, `description = "…"` | for people |
/// | `required`, `min_count = 1`, `max_count = 5` | how many values |
/// | `datatype = …` | the datatype of literals, such as `xsd::long` |
/// | `class = schema::Place` | the class of the nodes of a relation without a shape |
/// | `node_kind = shacl::IRIOrLiteral` | a node kind of SHACL, or several: `[shacl::IRI, shacl::Literal]` |
/// | `contains` | the node owns the values |
/// | `in = ["a", "b"]`, `has_value = …`, `default_value = …` | constants |
/// | `pattern = "…"`, `pattern_flags = "i"` | a regular expression of ECMAScript, written plainly: `^a/b$` |
/// | `min_length`, `max_length`, `min_inclusive`, `max_inclusive`, `min_exclusive`, `max_exclusive` | limits |
/// | `language_in = ["nl", "en-GB"]`, `unique_lang` | the languages of texts, and that there is one text for each |
/// | `equals`, `disjoint`, `less_than`, `less_than_or_equals` | another property, by its term |
/// | `order`, `group`, `display_rank`, `display_hidden`, `sort_by` | how it is shown |
/// | `deactivated` | declared and not checked |
/// | `hides_method` | the field has the name of a method of a node on purpose; the method is `p.this().size()` |
/// | `disallow` | the shape does without this inherited property: it takes no value there |
///
/// Name terms by the constants of an ontology (`linked_core::ontology!`), or write IRIs in full. The
/// prefixed names in a string such as `path = "ex:name"` are expanded when the shape is hashed, synced or
/// written as Turtle, so load the prefixes before that.
///
/// A property that is declared again in an extending shape takes nothing over from the inherited
/// one: repeat the pattern, lengths, ranges and `in` that should still hold.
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

/// Makes a type the values of one datatype. See the trait of the same name in `linked-core`.
#[proc_macro_derive(Literal, attributes(literal))]
pub fn derive_literal(input: TokenStream) -> TokenStream {
    let input = parse_macro_input!(input as DeriveInput);
    literal::literal(&input).unwrap_or_else(syn::Error::into_compile_error).into()
}

/// Declares a vocabulary: a module with a constant for every term.
///
/// ```text
/// ontology! {
///     /// The words of our shop.
///     #[ontology(suggested_prefix = "shop", data = ["shop.ttl"])]
///     pub mod shop = "https://example.org/ont/shop/" {
///         /// A bill for one customer.
///         Invoice,
///         total,
///         "3DModel",
///     }
/// }
/// ```
///
/// The module has
///
/// - a constant of the type `Iri` for each term: `shop::Invoice`, `shop::total`;
/// - `NAMESPACE`, and `ns("term")` for terms that are not listed;
/// - `ONTOLOGY`, to give to `register_ontologies`.
///
/// A term that is no Rust name gets the closest one: `3DModel` is `_3DModel`, `type` is `type_`,
/// `ISO639-2` is `ISO639_2`, and `ns`, `NAMESPACE` and `ONTOLOGY` get a `_` at the end as well.
/// `model = "3DModel"` gives a name of your own.
///
/// | Key in `#[ontology(…)]` | Meaning |
/// | --- | --- |
/// | `name = "…"` | its name in the package, when it is not the name of the module |
/// | `package = …` | a package name, or a constant `Package` with its path from the root, `crate::ACME`; that of the crate unless given, see `linked_core::package!` |
/// | `suggested_prefix = "…"` | the prefix it proposes; nothing loads it by itself |
/// | `data = ["…"]` | files with its data in Turtle, relative to this file; they become part of the program |
/// | `crate = path::to` | where `linked_core` is, when it was renamed |
///
/// Name the terms through the module, `shop::total`: imported with `use shop::*`, a constant like
/// `name` would take the place of variables of that name in patterns.
#[proc_macro]
pub fn ontology(input: TokenStream) -> TokenStream {
    let ontology = parse_macro_input!(input as ontology::Ontology);
    ontology.expand().unwrap_or_else(syn::Error::into_compile_error).into()
}
