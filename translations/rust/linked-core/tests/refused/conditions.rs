//! Conditions that say nothing, or that compare what cannot be compared.

#[path = "../contract/shapes.rs"]
mod shapes;

use linked_core::prelude::*;
use shapes::*;

fn main() {
    // where.equals/node-invalid
    let _ = Person::query().filter(|p| p.best_friend().eq("p3"));
    // select.inline-filter/not-a-condition
    let _ = Person::select(|p| p.friends().filter(|f| f.name()));
    // where.quantifiers/not-a-condition
    let _ = Person::query().filter(|p| p.friends().any(|f| f.name()));
    // group-by.refusals/having-not-a-condition
    let _ = Person::select(|p| p.hobby().named("hobby")).group_by(["hobby"]).having("hobby", |_| true);
    // A condition on members has no value.
    let _ = Person::query().filter(|p| {
        linked_core::expr::if_then(p.friends().any(|f| f.name().eq("Jinx")), "a", "b").eq("a")
    });
    // A boolean property by itself.
    let _ = Person::query().filter(|p| p.is_real_person());
    let _ = Person::query().filter(|p| p.name().eq("Moa") & p.is_real_person());
    let _ = Person::query().filter(|p| p.is_real_person() & p.friends().any(|f| f.name().eq("Moa")));
    // Several values where one is asked for.
    let _ = Person::query().filter(|p| p.friends().name().contains("x"));
    // Text and numbers do not mix.
    let _ = Person::query().filter(|p| p.name().eq(1));
    let _ = Metric::query().filter(|m| m.counted().gt("1"));
}
