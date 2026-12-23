//! A limit to what nests, so that no query, however it is put together, overflows the stack of the
//! thread that writes or drops it.

/// How deep conditions, computed values, sub-selects, described nodes and property paths can nest.
///
/// Every [`filter`](crate::Select::filter) after the first, every `&`, `|` and `+`, every
/// sub-select inside another, every node described inside another and every cell of an
/// [`rdf_list`](crate::rdf_list) is one level. What goes deeper is refused by `to_json()`. Lists of
/// values do not nest: [`is_in`](crate::Node::is_in) takes any number of them, and so does a
/// property of the type [`List`](crate::List).
pub const MAX_DEPTH: usize = 256;

/// How many operators and functions one condition or computed value can be made of. Only `pow` of a
/// `pow` comes near it.
pub(crate) const MAX_CALLS: usize = 100_000;

pub(crate) fn too_deep(what: &str, instead: &str) -> String {
    format!("{what} nests deeper than {MAX_DEPTH} levels, which no query can: {instead}")
}
