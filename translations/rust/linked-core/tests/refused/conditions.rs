//! Conditions that say nothing, or that compare what cannot be compared.

#[path = "../contract/shapes.rs"]
mod shapes;

use linked_core::prelude::*;
use shapes::*;

fn main() {
    // where.equals/node-invalid
    let _ = Person::query().where_(|p| p.best_friend().equals("p3"));
    // select.inline-filter/not-a-condition
    let _ = Person::select(|p| p.friends().where_(|f| f.name()));
    // where.quantifiers/not-a-condition
    let _ = Person::query().where_(|p| p.friends().some(|f| f.name()));
    // group-by.refusals/having-not-a-condition
    let _ = Person::select(|p| p.hobby().named("hobby")).group_by(["hobby"]).having("hobby", |_| true);
    // A condition on members has no value.
    let _ = Person::query().where_(|p| {
        linked_core::expr::if_then(p.friends().some(|f| f.name().equals("Jinx")), "a", "b").equals("a")
    });
    // where.logic/boolean-property-alone
    let _ = Person::query().where_(|p| p.is_real_person());
    // where.logic/boolean-property-last
    let _ = Person::query().where_(|p| p.name().equals("Moa") & p.is_real_person());
    // where.logic/boolean-property-last-or
    let _ = Person::query().where_(|p| p.name().equals("Moa") | p.is_real_person());
    // A boolean property and a condition on members.
    let _ = Person::query().where_(|p| p.is_real_person() & p.friends().some(|f| f.name().equals("Moa")));
    // Several values where one is asked for.
    let _ = Person::query().where_(|p| p.friends().name().contains("x"));
    // Nothing to compare with, which must not match everything.
    let _ = Person::delete_where(|p| p.name().contains(None::<&str>));
    let _ = Person::query().where_(|p| p.name().equals(None::<String>));
    // Text and numbers do not mix.
    let _ = Person::query().where_(|p| p.name().equals(1));
    let _ = Metric::query().where_(|m| m.counted().gt("1"));
}
