//! What the nodes of this app look like.

use linked_core::ontologies::{shacl, xsd};
use linked_core::{prelude::*, Date, Resource};

use crate::ontologies::{billing, schema};

#[derive(Shape)]
#[shape(target_class = schema::Person)]
pub struct Person {
    #[property(path = schema::name, min_length = 1, max_length = 80)]
    name: String,
    #[property(path = schema::email, pattern = r"^[^@\s]+@[^@\s]+$")]
    email: Option<String>,
    #[property(path = schema::knows)]
    knows: Vec<Person>,
    #[property(path = schema::nationality, class = schema::Country, node_kind = shacl::IRI)]
    nationality: Option<Resource>,
}

#[derive(Shape)]
#[shape(target_class = billing::Invoice)]
pub struct Invoice {
    #[property(path = billing::number, pattern = r"^\d{4}-\d{3}$")]
    number: String,
    #[property(path = billing::issuedOn)]
    issued_on: Date,
    #[property(path = billing::customer)]
    customer: Person,
    #[property(path = billing::status, in = [billing::Draft, billing::Sent, billing::Paid])]
    status: Resource,
    #[property(path = billing::line, contains, min_count = 1)]
    lines: Vec<InvoiceLine>,
}

/// A line has no life of its own: it goes when its invoice goes.
#[derive(Shape)]
#[shape(target_class = billing::InvoiceLine, dependent)]
pub struct InvoiceLine {
    #[property(path = billing::description, min_length = 1)]
    description: String,
    #[property(path = billing::amount, datatype = xsd::decimal, min_inclusive = 0, max_inclusive = 10_000)]
    amount: f64,
}

/// The shapes in the form in which programs exchange them.
pub fn as_json() -> serde_json::Value {
    let json = |text: String| -> serde_json::Value { serde_json::from_str(&text).expect("JSON") };
    let shapes = [Person::shape(), Invoice::shape(), InvoiceLine::shape()].into_iter();
    shapes
        .map(|shape| {
            let mut out = json(shape.to_json());
            out["label"] = out["name"].take();
            out["propertyShapes"] =
                shape.properties().iter().map(|property| json(property.to_json())).collect();
            out
        })
        .collect()
}
