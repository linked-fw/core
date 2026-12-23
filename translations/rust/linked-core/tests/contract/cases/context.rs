use linked_core::{prelude::*, Context, Select};

use super::entity;
use crate::shapes::*;
use crate::suite::Feature;

pub fn context(t: &mut Feature) {
    let names: fn() -> Select<Person> = || Person::select(|p| p.name());
    let user: Context<Person> = Person::context("user");
    let known = user.clone().with_value(entity("p3"));
    t.case("subject", names().for_node(&user));
    t.case("subject-set", names().for_node(&known));
    t.case("where", names().filter(|p| p.best_friend().eq(&user)));
    t.case("where-set", names().filter(|p| p.best_friend().eq(&known)));
    t.case("where-subject", names().filter(|p| p.eq(&user)));
    t.case("where-set-relation", names().filter(|p| p.friends().eq(&user)));
    t.case("where-some", names().filter(|p| p.friends().any(|f| f.eq(&user))));
    t.case("one-of", names().filter(|p| p.best_friend().is_in((&user, entity("p2")))));
    t.case("path", names().filter(|p| p.name().eq(user.name())));
    // The wire keeps only the last step of such a path.
    t.case("path-nested", names().filter(|p| p.name().eq(user.best_friend().name())));
    t.case("minus", names().minus(|p| p.eq(&user)));
    t.case("inline-filter", Person::select(|p| p.friends().filter(|f| f.best_friend().eq(&user)).name()));
    t.case("update-target", Person::update(|p| p.hobby().set("Chess")).for_node(&user));
    t.case("update-target-set", Person::update(|p| p.hobby().set("Chess")).for_node(&known));
    t.case("update-value-set", Person::update(|p| p.best_friend().set(&known)).for_node(entity("p1")));
    t.case("delete-set", Person::delete(&known));
    t.case("upsert-target", Person::upsert(|p| p.hobby().set("Chess")).for_node(&user));
    t.case("update-value", Person::update(|p| p.best_friend().set(&user)).for_node(entity("p1")));
    t.case("create-value", Person::create(|p| p.friends().set((entity("p2"), &user))));
    t.case("add", Person::update(|p| p.friends().add(&user)).for_node(entity("p1")));
    t.case("remove-set", Person::update(|p| p.friends().remove(&known)).for_node(entity("p1")));
    t.case("delete", Person::delete(&user));
}
