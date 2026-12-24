//! What cannot be read, sorted by or computed.

#[path = "../contract/shapes.rs"]
mod shapes;

use linked_core::{prelude::*, Resource};
use shapes::*;

fn main() {
    // select.class-relation/own-property
    let _ = Article::select(|a| a.topics().name());
    // select.sort/aggregate
    let _ = Person::query().order_by(|p| p.friends().size());
    // select.sort/string
    let _ = Person::query().order_by(|_| "name");
    // select.sort/nothing
    let _ = Person::query().order_by(|_| ());
    // expr.arithmetic/power-fraction
    let _ = Metric::select(|m| m.counted().power(1.5));
    // count/root-shape
    let _ = Resource::count();
    // A plain string is no field.
    let _ = Person::select(|_| "name");
    // A step after the transaction, which core would lose.
    let _ = Person::query().in_transaction("t-1").limit(1);
    // A property the shape does not have.
    let _ = Person::select(|p| p.nope());
}
