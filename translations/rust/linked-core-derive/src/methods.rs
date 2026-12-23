//! The methods of a node that a property of the same name would hide.

/// By name, in order. A test of `linked-core` keeps the list complete.
const METHODS: [&str; 29] = [
    "add",
    "all",
    "any",
    "as_node",
    "cast",
    "clone",
    "count",
    "count_distinct",
    "eq",
    "filter",
    "force_unset",
    "is_blank",
    "is_defined",
    "is_in",
    "is_iri",
    "is_not_defined",
    "named",
    "none",
    "not_in",
    "preload",
    "remove",
    "select",
    "select_all",
    "set",
    "str",
    "this",
    "type_property",
    "types",
    "unset",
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
