use linked_core::{expr, fields, prelude::*, Select};

use super::{day, entity, user};
use crate::shapes::*;
use crate::suite::Feature;

/// How many people there are per hobby, before it is grouped.
fn hobbies() -> Select<Person, impl Send + 'static> {
    Person::select(|p| fields! { hobby: p.hobby(), n: expr::count() })
}

pub fn group_by(t: &mut Feature) {
    t.case("count", hobbies().group_by(["hobby"]));
    t.case(
        "two-keys",
        Person::select(|p| fields! { hobby: p.hobby(), real: p.is_real_person(), n: expr::count() })
            .group_by(["real", "hobby"]),
    );
    t.case("key-only", Person::select(|p| p.hobby().named("hobby")).group_by(["hobby"]));
    t.case(
        "relation-key",
        Person::select(|p| fields! { friend: p.best_friend(), n: expr::count() }).group_by(["friend"]),
    );
    t.case(
        "nested-key",
        Person::select(|p| fields! { hobby: p.best_friend().hobby(), n: expr::count() }).group_by(["hobby"]),
    );
    t.case(
        "set-key",
        Person::select(|p| fields! { nick: p.nick_names(), n: expr::count() }).group_by(["nick"]),
    );
    t.case(
        "subject-key",
        Person::select(|p| fields! { person: p.clone(), n: p.friends().size() }).group_by(["person"]),
    );
    t.case("type-key", Person::select(|p| fields! { kind: p.types(), n: expr::count() }).group_by(["kind"]));
    t.case(
        "cast-key",
        Person::select(|p| {
            fields! { level: p.first_pet().as_::<Dog>().guard_dog_level(), n: expr::count() }
        })
        .group_by(["level"]),
    );
    t.case(
        "count-distinct",
        Person::select(|p| fields! { hobby: p.hobby(), names: p.name().count_distinct() })
            .group_by(["hobby"]),
    );
    t.case(
        "size",
        Person::select(|p| fields! { hobby: p.hobby(), friends: p.friends().size() }).group_by(["hobby"]),
    );
    t.case(
        "min-max",
        Person::select(|p| {
            fields! { hobby: p.hobby(), first: p.birth_date().min(), last: p.birth_date().max() }
        })
        .group_by(["hobby"]),
    );
    let last = || Person::select(|p| fields! { hobby: p.hobby(), last: p.birth_date().max() });
    t.case("max", last().group_by(["hobby"]));
    t.case(
        "arithmetic",
        Person::select(|p| fields! { hobby: p.hobby(), n: (expr::count() + 1) * 2 }).group_by(["hobby"]),
    );
    t.case("having", hobbies().group_by(["hobby"]).having("n", |n| n.gt(1)));
    t.case("having-key", hobbies().group_by(["hobby"]).having("hobby", |h| h.not_equals("Chess")));
    t.case(
        "having-size",
        Person::select(|p| fields! { hobby: p.hobby(), f: p.friends().size() })
            .group_by(["hobby"])
            .having("f", |f| f.gte(2)),
    );
    t.case(
        "having-two",
        hobbies().group_by(["hobby"]).having("n", |n| n.gt(1)).having("hobby", |h| h.equals("Chess")),
    );
    t.case(
        "having-relation",
        Person::select(|p| fields! { friend: p.best_friend(), n: expr::count() })
            .group_by(["friend"])
            .having("friend", |f| f.equals(entity("p2"))),
    );
    t.case(
        "having-set",
        Person::select(|p| fields! { friend: p.friends(), n: expr::count() })
            .group_by(["friend"])
            .having("friend", |f| f.equals(entity("p2"))),
    );
    t.case(
        "having-literals",
        Person::select(|p| fields! { nick: p.nick_names(), n: expr::count() })
            .group_by(["nick"])
            .having("nick", |n| n.not_equals("Sem")),
    );
    t.case(
        "having-type",
        Person::select(|p| fields! { kind: p.types(), n: expr::count() })
            .group_by(["kind"])
            .having("kind", |k| k.equals(field("Person"))),
    );
    t.case(
        "having-class-relation",
        Article::select(|a| fields! { topic: a.topics(), n: expr::count() })
            .group_by(["topic"])
            .having("topic", |t| t.equals(field("Birds"))),
    );
    t.case(
        "having-subject",
        Person::select(|p| fields! { person: p.this(), n: p.friends().size() })
            .group_by(["person"])
            .having("person", |p| p.equals(entity("p1"))),
    );
    t.case(
        "having-cast",
        Person::select(|p| fields! { level: p.first_pet().as_::<Dog>().guard_dog_level(), n: expr::count() })
            .group_by(["level"])
            .having("level", |l| l.gt(1)),
    );
    t.case(
        "having-literal-or-node",
        Notice::select(|n| fields! { about: n.about(), n: expr::count() })
            .group_by(["about"])
            .having("about", |a| a.equals("x")),
    );
    t.case("having-or", hobbies().group_by(["hobby"]).having("n", |n| n.gt(10) | n.equals(1)));
    t.case(
        "having-names",
        hobbies().group_by(["hobby"]).having("n", |n| {
            n.gt(1) & n.gte(2) & n.lt(9) & n.lte(8) & n.not_equals(5) & n.equals(6) & n.lt(7) & n.lte(7)
        }),
    );
    t.case(
        "having-date",
        Person::select(|p| fields! { friend: p.best_friend(), last: p.birth_date().max() })
            .group_by(["friend"])
            .having("last", |l| l.gt(day("2000-01-01"))),
    );
    t.case(
        "missing-values",
        Person::select(|p| {
            fields! {
                real: p.is_real_person(),
                n: expr::count(),
                first: p.birth_date().min(),
                last: p.birth_date().max(),
                hobbies: p.hobby().count_distinct(),
                nicks: p.nick_names().size(),
            }
        })
        .group_by(["real"]),
    );
    t.case(
        "two-paths",
        Person::select(|p| {
            fields! {
                kind: p.types(),
                n: expr::count(),
                friends: p.friends().size(),
                nicks: p.nick_names().size(),
                hobbies: p.hobby().count_distinct(),
                last: p.birth_date().max(),
            }
        })
        .group_by(["kind"]),
    );
    let youngest = || {
        Person::select(|p| fields! { real: p.is_real_person(), last: p.birth_date().max() })
            .group_by(["real"])
    };
    t.case("having-missing", youngest().having("last", |l| l.gt(day("1980-01-01"))));
    t.case("having-missing-not", youngest().having("last", |l| !l.gt(day("1987-01-01"))));
    t.case("order-missing", youngest().order_by(["last"]));
    t.case("order-missing-descending", youngest().order_by_desc(["last"]));
    t.case("order", hobbies().group_by(["hobby"]).order_by_desc(["n"]));
    t.case("order-list", hobbies().group_by(["hobby"]).order_by(["n", "hobby"]));
    t.case("paging", hobbies().group_by(["hobby"]).limit(10).offset(20));
    t.case("where", hobbies().where_(|p| p.name().is_defined()).group_by(["hobby"]));
    t.case("graphs", hobbies().group_by(["hobby"]).from("urn:graph:a"));
    t.case("nobody", hobbies().for_all(()).group_by(["hobby"]));
    t.case("subjects", hobbies().for_all([entity("p1"), entity("p2")]).group_by(["hobby"]));
    t.case(
        "everything",
        hobbies()
            .where_(|p| p.name().is_defined())
            .minus_shape::<Employee>()
            .from("urn:graph:a")
            .group_by(["hobby"])
            .having("n", |n| n.gt(1))
            .order_by_desc(["n"])
            .limit(10)
            .offset(5),
    );
    t.case(
        "everything-max",
        last()
            .where_(|p| p.name().is_defined())
            .group_by(["hobby"])
            .having("last", |l| l.lt(day("2020-01-01")))
            .order_by(["last"])
            .limit(10),
    );
    t.case("context", hobbies().where_(|p| p.best_friend().equals(user())).group_by(["hobby"]));
}

pub fn group_by_refusals(t: &mut Feature) {
    t.case("no-keys", hobbies().group_by([]));
    t.case("unknown-key", hobbies().group_by(["nope"]));
    t.case("list-form", Person::select(|p| p.hobby()).group_by(["hobby"]));
    t.case(
        "field-not-key",
        Person::select(|p| fields! { hobby: p.hobby(), name: p.name(), n: expr::count() })
            .group_by(["hobby"]),
    );
    t.case("aggregate-key", hobbies().group_by(["hobby", "n"]));
    t.case(
        "computed-key",
        Person::select(|p| fields! { len: p.name().strlen(), n: expr::count() }).group_by(["len"]),
    );
    t.case(
        "subselect-field",
        Person::select(|p| {
            fields! { hobby: p.hobby(), f: p.friends().select(|f| f.name().named("name")) }
        })
        .group_by(["hobby"]),
    );
    t.case(
        "filtered-field",
        Person::select(|p| {
            fields! { x: p.friends().where_(|f| f.name().equals("Moa")).name(), n: expr::count() }
        })
        .group_by(["x"]),
    );
    t.case(
        "mixed-aggregate",
        Metric::select(|m| fields! { c: m.counted(), x: m.score().max() + m.rating().abs() }).group_by(["c"]),
    );
    t.case("after-for", hobbies().for_(entity("p1")).group_by(["hobby"]));
    t.case("after-one", hobbies().one().group_by(["hobby"]));
    t.case("after-order", hobbies().order_by(|p| p.name()).group_by(["hobby"]));
    let card = Person::fields(|p| (p.name(), p.hobby()));
    t.case("after-preload", hobbies().preload(|p| p.best_friend(), &card).group_by(["hobby"]));
    t.case("aggregate-where", hobbies().where_(|p| p.friends().size().gt(1)).group_by(["hobby"]));
    t.case("order-unknown", hobbies().group_by(["hobby"]).order_by(["nope"]));
    t.case("having-unknown", hobbies().group_by(["hobby"]).having("nope", |n| n.gt(1)));
    t.no_compile("having-not-a-condition", "`true` is no condition");
}
