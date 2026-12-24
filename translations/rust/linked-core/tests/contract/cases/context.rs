use linked_core::{prelude::*, Select};

use super::{entity, user};
use crate::shapes::*;
use crate::suite::Feature;

pub fn context(t: &mut Feature) {
    let names: fn() -> Select<Person, Option<String>> = || Person::select(|p| p.name());
    let user = user();
    let known = user.clone().with_value(entity("p3"));
    t.case("subject", names().for_(&user));
    t.case("subject-set", names().for_(&known));
    let null = || names().for_(None::<&str>);
    t.case("subject-after-null", null().for_(&user));
    t.case("subject-set-after-null", null().for_(&known));
    t.case("where", names().where_(|p| p.best_friend().equals(&user)));
    t.case("where-set", names().where_(|p| p.best_friend().equals(&known)));
    t.case("where-subject", names().where_(|p| p.equals(&user)));
    t.case("where-set-relation", names().where_(|p| p.friends().equals(&user)));
    t.case("where-some", names().where_(|p| p.friends().some(|f| f.equals(&user))));
    t.case("one-of", names().where_(|p| p.best_friend().one_of((&user, entity("p2")))));
    t.case("path", names().where_(|p| p.name().equals(known.name())));
    t.case("path-nested", names().where_(|p| p.name().equals(known.best_friend().name())));
    t.case(
        "path-other-shape",
        Article::select(|a| a.title()).where_(|a| a.author().name().equals(known.name())),
    );
    let friends = |p: &PersonFields| p.friends().size();
    t.case("path-size", names().where_(|p| friends(&p).gt(known.friends().size())));
    t.case("path-size-first", names().where_(|_| known.friends().size().gt(1)));
    t.case(
        "path-size-other-shape",
        Article::select(|a| a.title()).where_(|a| a.word_count().gt(known.friends().size())),
    );
    t.case("sort", names().order_by(|_| known.name()));
    t.case("sort-computed", names().order_by(|p| p.name().equals(known.name())));
    t.case("minus", names().minus(|p| p.equals(&user)));
    t.case("inline-filter", Person::select(|p| p.friends().where_(|f| f.best_friend().equals(&user)).name()));
    t.case("update-target", Person::update(|p| p.hobby().set("Chess")).for_(&user));
    t.case("update-target-set", Person::update(|p| p.hobby().set("Chess")).for_(&known));
    t.case("update-value-set", Person::update(|p| p.best_friend().set(&known)).for_(entity("p1")));
    t.case("delete-set", Person::delete(&known));
    t.case("upsert-target", Person::upsert(|p| p.hobby().set("Chess")).for_(&user));
    t.case("update-value", Person::update(|p| p.best_friend().set(&user)).for_(entity("p1")));
    t.case("create-value", Person::create(|p| p.friends().set((entity("p2"), &user))));
    t.case("add", Person::update(|p| p.friends().add(&user)).for_(entity("p1")));
    t.case("remove-set", Person::update(|p| p.friends().remove(&known)).for_(entity("p1")));
    t.case("delete", Person::delete(&user));

    // A context is a value here, not a place that others write to: a query holds the one it was
    // given, and a later value is another context.
    let later = known.clone().with_value(entity("p4"));
    let chess = || Person::update(|p| p.hobby().set("Chess"));
    t.case("subject-then-changed", names().for_(&known));
    t.case("subject-then-set", names().for_(&user));
    t.case("subjects-then-changed", names().for_all((&known, entity("p1"))));
    t.case("update-target-then-changed", chess().for_(&known));
    t.case("update-target-then-set", chess().for_(&user));
    t.case("upsert-target-then-changed", Person::upsert(|p| p.hobby().set("Chess")).for_(&known));
    let removed = || Person::update(|p| p.friends().remove(&later)).for_(entity("p1"));
    t.case("remove-then-changed", removed());
    t.case("remove-then-set", removed());
    t.case("add-set", Person::update(|p| p.friends().add(&known)).for_(entity("p1")));

    let worker = Employee::context("user").with_value(entity("p3"));
    t.case("path-override", names().where_(|p| p.name().equals(worker.name())));
    t.case("path-argument", Article::select(|a| a.title()).where_(|a| a.title().contains(known.name())));
    t.case("path-field", Person::select(|p| fields! { mine: p.name(), theirs: known.name() }));
    t.case("path-field-other-shape", Article::select(|a| fields! { title: a.title(), theirs: known.name() }));
    t.case("quantifier", names().where_(|_| known.friends().some(|f| f.name().equals("Moa"))));
    t.case("update-computed", Person::update(|p| p.name().set(known.name().ucase())).for_(entity("p1")));
    t.case("subjects-unset", names().for_all((&user, entity("p1"))));
    t.case("remove-unset", Person::update(|p| p.friends().remove(&user)).for_(entity("p1")));
}
