//! The queries, by the area of the language they show.

use std::cell::RefCell;

use linked_core::{iri, prelude::*, Context, Date, DateTime, Iri};

use crate::shapes::Person;

pub mod answers;
pub mod context;
pub mod expr;
pub mod extension;
pub mod fieldset;
pub mod fixtures;
pub mod graphs;
pub mod group;
pub mod hash;
pub mod mutation;
pub mod registry;
pub mod select;
pub mod shape;
pub mod sync;
pub mod turtle;
pub mod values;
pub mod where_;

thread_local! {
    static USER: RefCell<Option<String>> = const { RefCell::new(None) };
}

/// Gives the context "user" of the queries that are made after this a node, or none. A context is a
/// value here and part of the query: there is no place where one is set for a query made before.
pub fn set_user(node: Option<&str>) {
    USER.set(node.map(str::to_owned));
}

pub fn user() -> Context<Person> {
    Person::context("user").with_value(USER.with_borrow(Clone::clone).map(iri))
}

/// A node of the data the contract's queries are about.
pub fn entity(id: &str) -> Iri {
    iri(format!("linked://tmp/entities/{id}"))
}

pub fn day(text: &str) -> Date {
    text.parse().expect("a day")
}

pub fn time(text: &str) -> DateTime {
    text.parse().expect("a moment")
}
