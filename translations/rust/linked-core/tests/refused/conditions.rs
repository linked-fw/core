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
    // where.quantifiers/relation-alone
    let _ = Person::query().where_(|p| p.friends().some(|f| f.friends()));
    // where.quantifier-logic/and-relation
    let _ = Person::query().where_(|p| p.friends().some(|f| f.name().equals("Jinx")) & p.best_friend());
    // where.logic/other-datatype
    let _ = Article::query().where_(|a| a.published_on());
    // where.logic/other-datatype-last
    let _ = Article::query().where_(|a| a.published() & a.published_on());
    // where.logic/other-datatype-not
    let _ = Article::query().where_(|a| !a.published_on());
    // where.logic/relation
    let _ = Person::query().where_(|p| p.friends());
    // where.logic/relation-last
    let _ = Person::query().where_(|p| p.is_real_person() & p.best_friend());
    // where.logic/node
    let _ = Person::query().where_(|p| p);
    // Several values where one is asked for.
    let _ = Person::query().where_(|p| p.friends().name().contains("x"));
    // Nothing to compare with, which must not match everything.
    let _ = Person::delete_where(|p| p.name().contains(None::<&str>));
    let _ = Person::query().where_(|p| p.name().equals(None::<String>));
    // Text and numbers do not mix.
    let _ = Person::query().where_(|p| p.name().equals(1));
    let _ = Metric::query().where_(|m| m.counted().gt("1"));
}
