//! The methods of a node that a property of the same name would hide.

/// By name, in order. A test of `linked-core` keeps the list complete.
const METHODS: [&str; 33] = [
    "add",
    "as_",
    "as_node",
    "clone",
    "count_distinct",
    "equals",
    "every",
    "force_unset",
    "is_blank",
    "is_defined",
    "is_iri",
    "is_not_defined",
    "named",
    "none",
    "none_exist",
    "not_one_of",
    "one_of",
    "preload_for",
    "remove",
    "select",
    "select_all",
    "set",
    "shared_as",
    "shared_with",
    "size",
    "some",
    "some_exist",
    "str",
    "this",
    "type_property",
    "types",
    "unset",
    "where_",
];

/// What is wrong with a field of this name, if anything.
pub fn problem(name: &str, label: &str, hides_method: bool) -> Option<String> {
    let known = METHODS.contains(&name);
    let rename = format!("rename the field and keep the name on the wire with `label = \"{label}\"`");
    match (known, hides_method) {
        (true, true) if name == "this" => {
            Some(format!("`this()` is the way to a method that a property hides: {rename}"))
        }
        (true, false) => Some(format!(
            "`{name}` is a method of every node, and a property of this name would take its place: {rename}. \
             To hide the method, add `hides_method`; it is still there as `p.this().{name}(…)`"
        )),
        (false, true) => {
            Some(format!("`{name}` hides no method of a node, so `hides_method` does not belong here"))
        }
        _ => None,
    }
}
