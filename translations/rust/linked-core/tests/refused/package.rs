//! The package of a crate is named in its root.

mod inside {
    linked_core::package!("acme-shop");
}

fn main() {}
