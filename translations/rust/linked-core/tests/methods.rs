//! A property with the name of a method of a node says so. The derive has the list of the methods.
#![allow(dead_code)]

use std::collections::BTreeSet;

use linked_core::prelude::*;

/// The methods that the sources give every node, whatever its shape.
fn methods() -> BTreeSet<String> {
    let mut methods = BTreeSet::from(["as_node", "clone", "named"].map(str::to_owned));
    for source in [include_str!("../src/handle.rs"), include_str!("../src/mutation.rs")] {
        let mut of_every_node = false;
        for line in source.lines() {
            if line.starts_with("impl") {
                of_every_node = line.contains("Node<S, ") && !line.contains(" for ");
            }
            let method = line.strip_prefix("    pub fn ").filter(|_| of_every_node);
            methods
                .extend(method.map(|method| method.split(['(', '<']).next().unwrap_or_default().to_owned()));
            if of_every_node && line == "    unset!();" {
                methods.extend(["unset", "force_unset"].map(str::to_owned));
            }
        }
    }
    // The name every node has. A shape that gives `label` a path of its own means that one.
    methods.remove("label");
    methods
}

#[test]
fn the_derive_knows_every_method() {
    let source = include_str!("../../linked-core-derive/src/methods.rs");
    let known = source.lines().filter_map(|line| line.strip_prefix("    \"")?.strip_suffix("\","));
    assert_eq!(known.map(str::to_owned).collect::<BTreeSet<_>>(), methods());
}

#[derive(Shape)]
struct Meter {
    #[property(path = "https://example.org/count", label = "count")]
    counted: Option<i32>,
    #[property(path = "https://example.org/filter", hides_method)]
    filter: Vec<Meter>,
}

#[test]
fn a_hidden_method_is_behind_this() {
    let query = Meter::select(|m| {
        let some = m.filter().this().filter(|f| f.counted().gt(1)).counted();
        (m.counted(), m.filter().count(), m.filter().filter().counted(), some)
    });
    let json = query.to_json().expect("a query");
    let fields =
        r#"["count",{"filter":{"aggregation":"count"}},"filter.filter.count",{"filter.count":{"where":"#;
    assert!(json.contains(fields), "{json}");
}
