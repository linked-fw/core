//! A limit to what nests, so that no query, however it is put together, overflows the stack of the
//! thread that writes or drops it.

use std::cell::Cell;

/// How deep conditions, computed values, sub-selects, described nodes and property paths can nest.
///
/// Every [`where_`](crate::Select::where_) after the first, every `&`, `|` and `+`, every
/// sub-select inside another, every node described inside another and every cell of an
/// [`rdf_list`](crate::rdf_list) is one level. What goes deeper is refused by `to_json()`. Lists of
/// values do not nest: [`one_of`](crate::Node::one_of) takes any number of them, and so does a
/// property of the type [`List`](crate::List).
pub const MAX_DEPTH: usize = 256;

/// How many operators and functions one condition or computed value can be made of. Only `pow` of a
/// `pow` comes near it.
pub(crate) const MAX_CALLS: usize = 100_000;

pub(crate) fn too_deep(what: &str, instead: &str) -> String {
    format!("{what} nests deeper than {MAX_DEPTH} levels, which no query can: {instead}")
}

thread_local! {
    /// How many closures of the queries being built are running inside each other.
    static OPEN: Cell<usize> = const { Cell::new(0) };
}

/// Runs a closure of a query that can stand inside another one. Nothing when that is too deep: a
/// function that calls itself in such closures is stopped here, before its calls fill the stack.
pub(crate) fn one_deeper<T>(build: impl FnOnce() -> T) -> Option<T> {
    struct Close;
    impl Drop for Close {
        fn drop(&mut self) {
            OPEN.set(OPEN.get() - 1);
        }
    }
    if OPEN.get() >= MAX_DEPTH {
        return None;
    }
    OPEN.set(OPEN.get() + 1);
    let _close = Close;
    Some(build())
}
