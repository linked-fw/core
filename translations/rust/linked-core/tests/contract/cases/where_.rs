use linked_core::{prelude::*, DateTime, Many, One, Select};

use super::{day, entity, time};
use crate::shapes::*;
use crate::suite::Feature;

fn names() -> Select<Person, Option<String>> {
    Person::select(|p| p.name())
}

fn titles() -> Select<Article, String> {
    Article::select(|a| a.title())
}

fn counts() -> Select<Metric, Option<i32>> {
    Metric::select(|m| m.counted())
}

pub fn where_equals(t: &mut Feature) {
    let digits = || Notice::select(|n| n.digits());
    t.case("literal-by-node-kind", digits().where_(|n| n.subtitle().literal().equals("x")));
    t.case("literal-by-node-kind-number", digits().where_(|n| n.subtitle().literal().equals(3)));
    t.case("literal-by-node-kind-set", digits().where_(|n| n.remarks().literal().equals("x")));
    t.untyped("date-with-time", counts().where_(|m| m.joined_on().equals(time("2024-12-31T14:30:00Z"))));
    t.case("string", names().where_(|p| p.name().equals("Semmy")));
    t.case("integer", counts().where_(|m| m.counted().equals(42)));
    t.case("decimal", Metric::select(|m| m.score()).where_(|m| m.score().equals(1.5)));
    t.case("boolean", names().where_(|p| p.is_real_person().equals(true)));
    t.case("boolean-false", names().where_(|p| p.is_real_person().equals(false)));
    t.case("date-time", names().where_(|p| p.birth_date().equals(time("1990-05-17T08:30:15.250Z"))));
    t.case("date", counts().where_(|m| m.joined_on().equals(day("2020-06-15"))));
    t.case("node", names().where_(|p| p.best_friend().equals(entity("p3"))));
    t.case("subject", names().where_(|p| p.equals(entity("p1"))));
    t.case("nested", names().where_(|p| p.best_friend().name().equals("Moa")));
    t.case("nested-node", names().where_(|p| p.best_friend().best_friend().equals(entity("p3"))));
    t.case("empty-string", names().where_(|p| p.name().equals("")));
    t.case("path", names().where_(|p| p.name().equals(p.hobby())));
    t.case("path-nested", names().where_(|p| p.name().equals(p.best_friend().name())));
    t.case("eq", counts().where_(|m| m.counted().equals(42)));
    t.case("complex-path", PathNode::select(|n| n.friend_name()).where_(|n| n.friend_name().equals("Bea")));
    t.case("cast", names().where_(|p| p.first_pet().as_::<Dog>().guard_dog_level().equals(3)));
    t.no_compile("node-invalid", "a node is compared with an IRI or a context, not with text");
}

pub fn where_implicit_some(t: &mut Feature) {
    let titles = || Article::select(|a| a.title());
    t.case("untyped-relation", titles().where_(|a| a.sources().equals(field("Archive"))));
    t.case("literal-set", names().where_(|p| p.nick_names().equals("Sem")));
    t.case("through-relation", names().where_(|p| p.friends().name().equals("Moa")));
    t.case("through-two", names().where_(|p| p.friends().friends().name().equals("Moa")));
    t.case("relation-set", names().where_(|p| p.friends().equals(entity("p2"))));
    t.case("relation-set-not", names().where_(|p| !p.friends().equals(entity("p2"))));
    t.case("nested-relation-set", names().where_(|p| p.best_friend().friends().equals(entity("p2"))));
}

pub fn where_compare(t: &mut Feature) {
    let millennium: DateTime = day("2000-01-01").into();
    // Core has two names for each comparison; the pairs are one method here.
    t.case("neq", counts().where_(|m| m.counted().not_equals(1)));
    t.case("not-equals", counts().where_(|m| m.counted().not_equals(1)));
    t.case("neq-string", names().where_(|p| p.name().not_equals("Alice")));
    t.case("neq-boolean", names().where_(|p| p.is_real_person().not_equals(true)));
    t.case("gt", counts().where_(|m| m.counted().gt(1)));
    t.case("greater-than", counts().where_(|m| m.counted().gt(1)));
    t.case("gte", counts().where_(|m| m.counted().gte(1)));
    t.case("greater-than-or-equal", counts().where_(|m| m.counted().gte(1)));
    t.case("lt", counts().where_(|m| m.counted().lt(1)));
    t.case("less-than", counts().where_(|m| m.counted().lt(1)));
    t.case("lte", counts().where_(|m| m.counted().lte(1)));
    t.case("less-than-or-equal", counts().where_(|m| m.counted().lte(1)));
    t.case("date", names().where_(|p| p.birth_date().gt(millennium)));
    t.case("string", names().where_(|p| p.name().lt("M")));
    t.case("string-gt", names().where_(|p| p.name().gt("M")));
    t.case("string-gte", names().where_(|p| p.name().gte("M")));
    t.case("string-lte", names().where_(|p| p.name().lte("M")));
    t.case("date-gte", names().where_(|p| p.birth_date().gte(millennium)));
    t.case("path", counts().where_(|m| m.score().gt(m.rating())));
    t.case("nested", names().where_(|p| p.best_friend().birth_date().lte(millennium)));
    t.case("range", counts().where_(|m| m.counted().gte(1) & m.counted().lt(10)));
}

pub fn where_one_of(t: &mut Feature) {
    t.case(
        "nodes-and-literals",
        Notice::select(|n| n.digits()).where_(|n| n.about().literal().one_of(("x", field("About")))),
    );
    t.case("strings", names().where_(|p| p.hobby().one_of(["Chess", "Go"])));
    t.case("not-strings", names().where_(|p| p.hobby().not_one_of(["Golf"])));
    t.case("numbers", counts().where_(|m| m.counted().one_of((1, 2, 3.5))));
    t.case("dates", names().where_(|p| p.birth_date().one_of([day("2000-01-01"), day("2001-01-01")])));
    t.case("nodes", names().where_(|p| p.best_friend().one_of([entity("p1"), entity("p2")])));
    t.case("not-nodes", names().where_(|p| p.best_friend().not_one_of([entity("p1")])));
    t.case("subject", names().where_(|p| p.one_of([entity("p1"), entity("p2")])));
    t.case("subject-not", names().where_(|p| p.not_one_of([entity("p1")])));
    t.case("computed-members", names().where_(|p| p.name().one_of((p.hobby().str(), "Moa"))));
    t.case("empty", names().where_(|p| p.hobby().one_of(Vec::<String>::new())));
    t.case("computed", names().where_(|p| p.name().lcase().one_of(["moa", "jinx"])));
    t.case("computed-not", names().where_(|p| p.name().lcase().not_one_of(["moa"])));
    t.case("negated", names().where_(|p| !p.hobby().one_of(["Chess"])));
    t.case("node-paths", names().where_(|p| p.best_friend().one_of((p.first_pet(), p))));
}

pub fn where_logic(t: &mut Feature) {
    t.case("and", names().where_(|p| p.name().equals("Moa") & p.hobby().equals("Jogging")));
    t.case("and-operators", counts().where_(|m| m.counted().gt(1) & m.rating().lte(4.5)));
    t.case("and-same-key", names().where_(|p| p.name().equals("Moa") & p.name().not_equals("Jinx")));
    t.case(
        "and-three",
        names().where_(|p| p.name().equals("Moa") & p.hobby().equals("Go") & p.is_real_person().equals(true)),
    );
    t.case(
        "and-four",
        names().where_(|p| {
            p.name().equals("Moa")
                & p.hobby().equals("Go")
                & p.is_real_person().equals(true)
                & p.best_friend().equals(entity("p1"))
        }),
    );
    t.case(
        "and-right-nested",
        names()
            .where_(|p| p.name().equals("Moa") & (p.hobby().equals("Go") & p.is_real_person().equals(true))),
    );
    t.case(
        "and-pairs",
        names().where_(|p| {
            (p.name().equals("Moa") & p.hobby().equals("Go"))
                & (p.best_friend().name().equals("Jinx") & p.is_real_person().equals(true))
        }),
    );
    t.case("or", names().where_(|p| p.name().equals("Moa") | p.hobby().equals("Jogging")));
    t.case(
        "or-three",
        names().where_(|p| p.name().equals("Moa") | p.name().equals("Jinx") | p.name().equals("Quinn")),
    );
    t.case(
        "or-then-and",
        names()
            .where_(|p| (p.name().equals("Jinx") | p.hobby().equals("Go")) & p.is_real_person().equals(true)),
    );
    t.case(
        "or-of-ands",
        names().where_(|p| {
            p.name().equals("Jinx") & p.hobby().equals("Go")
                | p.name().equals("Moa") & p.hobby().equals("Chess")
        }),
    );
    t.case("not", names().where_(|p| !p.name().equals("Moa")));
    t.case("not-function", names().where_(|p| !p.name().equals("Moa")));
    t.case("not-and", names().where_(|p| !(p.name().equals("Moa") & p.hobby().equals("Go"))));
    t.case("not-or", names().where_(|p| !(p.name().equals("Moa") | p.hobby().equals("Go"))));
    t.case("not-inside-and", names().where_(|p| p.name().equals("Moa") & !p.hobby().equals("Go")));
    t.case(
        "or-inside-and",
        names().where_(|p| p.name().equals("Moa") & (p.hobby().equals("Go") | p.hobby().equals("Chess"))),
    );
    t.case("several-not", names().where_(|p| !p.friends().name().equals("Moa")));
    t.case("several-some-neq", names().where_(|p| p.friends().some(|f| f.name().not_equals("Moa"))));
    t.case("several-literals-not", names().where_(|p| !p.nick_names().equals("S")));
    t.case("several-double-not", names().where_(|p| !!p.nick_names().equals("S")));
    t.case("several-not-or", names().where_(|p| !(p.nick_names().equals("S") | p.name().equals("Moa"))));
    t.case("several-not-field", Person::select(|p| p.nick_names()).where_(|p| !p.nick_names().equals("X")));
    t.case("boolean-property-alone", names().where_(|p| p.is_real_person()));
    t.case("boolean-property-last", names().where_(|p| p.name().equals("Moa") & p.is_real_person()));
    t.case("boolean-property-last-or", names().where_(|p| p.name().equals("Moa") | p.is_real_person()));
    t.case("boolean-property-both", titles().where_(|a| a.published() & !a.published()));
    t.case("boolean-property-path", names().where_(|p| p.best_friend().is_real_person()));
    t.case(
        "boolean-property-outer",
        names().where_(|p| p.friends().some(|f| f.name().equals("Moa") & p.is_real_person())),
    );
    // The struct says that it is a text, which is no condition; read by name it can be one.
    let by_name = || Select::from_shape(Article::shape().id()).select(|a| a.value("title"));
    t.case("untyped-property", by_name().where_(|a| a.value("title").equals("Dikes") & a.value("legacyId")));
    t.case("untyped-property-not", by_name().where_(|a| !a.value("legacyId")));
    t.case("untyped-property-alone", by_name().where_(|a| a.value("legacyId")));
    for case in ["other-datatype", "other-datatype-last", "other-datatype-not"] {
        t.no_compile(case, "a date is no condition");
    }
    for case in ["relation", "relation-last", "node"] {
        t.no_compile(case, "a node is no condition");
    }
    t.case("double-not", names().where_(|p| !!p.name().equals("Moa")));
    t.case("boolean-property", names().where_(|p| p.is_real_person() & p.name().equals("Moa")));
    t.case("boolean-property-not", names().where_(|p| !p.is_real_person()));
    t.case("boolean-property-or", names().where_(|p| p.is_real_person() | p.name().equals("Moa")));
    t.case(
        "boolean-property-nested",
        names().where_(|p| {
            (p.is_real_person() & p.name().equals("Semmy"))
                | (p.hobby().equals("Chess") & p.name().equals("Jinx"))
        }),
    );
    t.case("boolean-property-not-and", names().where_(|p| p.name().equals("Moa") & !p.is_real_person()));
}

pub fn where_quantifiers(t: &mut Feature) {
    let titles = || Article::select(|a| a.title());
    t.case("untyped-relation", titles().where_(|a| a.sources().some(|s| s.label().equals("Archive"))));
    t.case("untyped-relation-none", titles().where_(|a| a.sources().none(|s| s.label().equals("Archive"))));
    t.case("some", names().where_(|p| p.friends().some(|f| f.name().equals("Moa"))));
    t.case("every", names().where_(|p| p.friends().every(|f| f.name().equals("Moa"))));
    t.case("none", names().where_(|p| p.friends().none(|f| f.hobby().equals("Chess"))));
    t.case(
        "some-and",
        names().where_(|p| p.friends().some(|f| f.name().equals("Moa") & f.hobby().equals("Go"))),
    );
    t.case(
        "every-or",
        names().where_(|p| p.friends().every(|f| f.name().equals("Moa") | f.name().equals("Jinx"))),
    );
    t.case("nested-path", names().where_(|p| p.best_friend().friends().some(|f| f.name().equals("Moa"))));
    t.case("set-of-set", names().where_(|p| p.friends().friends().some(|f| f.name().equals("Moa"))));
    t.case("member-path", names().where_(|p| p.friends().some(|f| f.best_friend().name().equals("Moa"))));
    t.case("member-itself", names().where_(|p| p.friends().some(|f| f.equals(entity("p2")))));
    t.case("member-one-of", names().where_(|p| p.friends().some(|f| f.one_of([entity("p2"), entity("p3")]))));
    t.case("member-defined", names().where_(|p| p.friends().every(|f| f.hobby().is_defined())));
    t.case("comparison", names().where_(|p| p.friends().some(|f| f.birth_date().lt(day("2000-01-01")))));
    t.case("outer-path", names().where_(|p| p.friends().some(|f| f.name().equals(p.best_friend().name()))));
    t.case(
        "two-of-the-member",
        names().where_(|p| p.friends().some(|f| f.name().equals("Moa") & f.name().equals(f.hobby()))),
    );
    t.case("some-not", names().where_(|p| !p.friends().some(|f| f.hobby().equals("Chess"))));
    t.case("none-not", names().where_(|p| !p.friends().none(|f| f.hobby().equals("Chess"))));
    t.case("every-not", names().where_(|p| !p.friends().every(|f| f.hobby().equals("Chess"))));
    t.case("some-of-not", names().where_(|p| p.friends().some(|f| !f.hobby().equals("Chess"))));
    t.case("none-of-not", names().where_(|p| p.friends().none(|f| !f.hobby().equals("Chess"))));
    t.case("every-of-not", names().where_(|p| p.friends().every(|f| !f.hobby().equals("Chess"))));
    t.case("in-expression", names().where_(|p| p.friends().some(|f| f.name().strlen().gt(3))));
    t.no_compile("not-a-condition", "a text property is no condition");
    t.case(
        "boolean-property",
        names().where_(|p| p.friends().some(|f| f.is_real_person() & f.name().equals("Moa"))),
    );
    t.case("boolean-property-every", names().where_(|p| p.friends().none(|f| !f.is_real_person())));
    let players =
        |p: &<Person as Shape>::Fields<Person, One>| p.friends().where_(|f| f.hobby().equals("Chess"));
    t.case("filtered-some", names().where_(|p| players(&p).some(|f| f.name().equals("Moa"))));
    t.case("filtered-none", names().where_(|p| players(&p).none(|f| f.name().equals("Moa"))));
    t.case("filtered-every", names().where_(|p| players(&p).every(|f| f.name().equals("Moa"))));
    t.case("filtered-every-not", names().where_(|p| !players(&p).every(|f| f.name().equals("Moa"))));
    t.case("filtered-equals", names().where_(|p| players(&p).equals(entity("p2"))));
    t.case(
        "filtered-nested",
        names().where_(|p| players(&p).every(|f| f.friends().some(|g| g.name().equals("Moa")))),
    );
    t.case(
        "filtered-cast",
        names().where_(|p| {
            let guards = p.pets().as_::<Dog>().where_(|d| d.guard_dog_level().gt(1));
            guards.some(|d| d.best_friend().is_defined())
        }),
    );
    t.case("filtered-path", names().where_(|p| players(&p).name().equals("Moa")));
    t.case("filtered-earlier", names().where_(|p| players(&p).friends().some(|f| f.name().equals("Moa"))));
    t.case(
        "outer-prebuilt",
        names().where_(|p| {
            let moa = p.name().equals("Moa");
            p.friends().some(|f| f.friends().some(|g| g.hobby().equals("Chess") & moa.clone()))
        }),
    );
    t.case("outer-alone", names().where_(|p| p.friends().every(|_| p.name().equals("Moa"))));
    t.case("boolean-property-alone", names().where_(|p| p.friends().some(|f| f.is_real_person())));
    t.case("boolean-property-every-one", names().where_(|p| p.friends().every(|f| f.is_real_person())));
    t.no_compile("relation-alone", "a node is no condition");
}

/// Conditions that use the node around them: the closure takes it as it is.
pub fn where_outer(t: &mut Feature) {
    t.case("node", names().where_(|p| p.friends().some(|f| f.best_friend().equals(&p))));
    t.case("node-is-member", names().where_(|p| p.friends().some(|f| f.equals(&p))));
    t.case("node-on-the-left", names().where_(|p| p.friends().some(|f| p.equals(f))));
    t.case("left", names().where_(|p| p.friends().some(|f| p.name().equals(f.name()))));
    t.case("one-of", names().where_(|p| p.friends().some(|f| f.one_of((&p, p.best_friend())))));
    t.case("not-equals", names().where_(|p| p.friends().some(|f| f.name().not_equals(p.name()))));
    t.case(
        "operators",
        names().where_(|p| {
            p.friends().some(|f| f.birth_date().lt(p.birth_date()) & f.name().not_equals(p.name()))
        }),
    );
    t.case(
        "quantifier",
        names().where_(|p| p.friends().some(|f| p.friends().some(|g| g.name().equals(f.hobby())))),
    );
    t.case(
        "two-out",
        names().where_(|p| {
            p.friends()
                .some(|f| f.friends().some(|g| g.name().equals(p.name()) & g.hobby().equals(f.hobby())))
        }),
    );
    t.case("size", names().where_(|p| p.friends().some(|f| f.friends().size().gt(p.friends().size()))));
    t.case("size-left", names().where_(|p| p.friends().some(|_| p.friends().size().gt(1))));
    t.case("computed", names().where_(|p| p.friends().some(|f| f.name().strlen().gt(p.name().strlen()))));
    t.case(
        "cast",
        names()
            .where_(|p| p.friends().some(|f| f.name().strlen().gt(p.pets().as_::<Dog>().guard_dog_level()))),
    );
    t.case("boolean", names().where_(|p| p.friends().some(|f| p.is_real_person() & f.name().equals("Moa"))));
    t.case("every", names().where_(|p| p.friends().every(|f| f.hobby().equals(p.hobby()))));
    t.case(
        "filtered",
        names().where_(|p| {
            p.friends().where_(|f| f.hobby().equals(p.hobby())).some(|f| f.name().not_equals(p.name()))
        }),
    );
    t.case("implicit-some", names().where_(|p| p.friends().equals(p.best_friend())));
    t.case("minus", names().minus(|p| p.friends().some(|f| f.name().equals(p.name()))));
    t.case("sort-filter", names().order_by(|p| p.friends().where_(|f| f.hobby().equals(p.hobby())).name()));
    t.case("count", names().where_(|p| p.friends().some(|f| f.name().equals(p.name()))).count());
    t.case(
        "update",
        Person::update(|p| p.hobby().set("Go")).where_(|p| p.friends().some(|f| f.name().equals(p.name()))),
    );
    t.case("delete", Person::delete_where(|p| p.friends().some(|f| f.name().equals(p.name()))));
    let mut other = None;
    let _ = names().where_(|p| {
        let is_moa = p.name().equals("Moa");
        other = Some(p);
        is_moa
    });
    let other = other.expect("the closure was called");
    t.case("other-query", names().where_(|p| p.friends().some(|f| f.name().equals(other.name()))));
}

pub fn where_node_path(t: &mut Feature) {
    t.case("path", names().where_(|p| p.best_friend().equals(p.first_pet())));
    t.case("subject", names().where_(|p| p.best_friend().equals(&p)));
    t.case("subject-left", names().where_(|p| p.equals(p.best_friend())));
}

pub fn where_quantifier_bare(t: &mut Feature) {
    let players =
        |p: &<Person as Shape>::Fields<Person, One>| p.friends().where_(|f| f.hobby().equals("Chess"));
    t.case("some", names().where_(|p| p.friends().some_exist()));
    t.case("none", names().where_(|p| p.friends().none_exist()));
    t.case("filtered-some", names().where_(|p| players(&p).some_exist()));
    t.case("filtered-none", names().where_(|p| players(&p).none_exist()));
    t.case("nested", names().where_(|p| p.friends().some(|f| f.pets().none_exist())));
    t.case("earlier-none", names().where_(|p| players(&p).friends().none(|f| f.name().equals("Moa"))));
    t.case("earlier-every", names().where_(|p| players(&p).friends().every(|f| f.name().equals("Moa"))));
    t.case("earlier-equals", names().where_(|p| players(&p).friends().equals(entity("p2"))));
    t.case(
        "earlier-far",
        names().where_(|p| players(&p).best_friend().friends().some(|f| f.name().equals("Moa"))),
    );
    t.case(
        "earlier-outer",
        names().where_(|p| {
            p.friends()
                .where_(|f| f.hobby().not_equals(p.hobby()))
                .friends()
                .some(|g| g.name().not_equals(p.name()))
        }),
    );
    t.case("earlier-size", names().where_(|p| players(&p).friends().size().gt(1)));
}

pub fn where_quantifier_nesting(t: &mut Feature) {
    t.case(
        "some-some",
        names().where_(|p| p.friends().some(|f| f.friends().some(|g| g.name().equals("Moa")))),
    );
    t.case(
        "some-none",
        names().where_(|p| p.friends().some(|f| f.friends().none(|g| g.name().equals("Moa")))),
    );
    t.case(
        "some-every",
        names().where_(|p| p.friends().some(|f| f.friends().every(|g| g.name().equals("Moa")))),
    );
    t.case(
        "every-some",
        names().where_(|p| p.friends().every(|f| f.friends().some(|g| g.name().equals("Moa")))),
    );
    t.case(
        "every-none",
        names().where_(|p| p.friends().every(|f| f.friends().none(|g| g.name().equals("Moa")))),
    );
    t.case(
        "every-every",
        names().where_(|p| p.friends().every(|f| f.friends().every(|g| g.name().equals("Moa")))),
    );
    t.case(
        "none-some",
        names().where_(|p| p.friends().none(|f| f.friends().some(|g| g.name().equals("Moa")))),
    );
    t.case(
        "none-none",
        names().where_(|p| p.friends().none(|f| f.friends().none(|g| g.name().equals("Moa")))),
    );
    t.case(
        "none-every",
        names().where_(|p| p.friends().none(|f| f.friends().every(|g| g.name().equals("Moa")))),
    );
    t.case(
        "three",
        names().where_(|p| p.friends().some(|f| f.friends().some(|g| g.pets().some(|x| x.is_iri())))),
    );
    t.case(
        "chain-inside",
        names().where_(|p| {
            p.friends().some(|f| f.friends().some(|g| g.name().equals("Moa")) & f.name().equals("Jinx"))
        }),
    );
    t.case(
        "chain-inside-every",
        names().where_(|p| {
            p.friends().every(|f| f.friends().some(|g| g.name().equals("Moa")) | f.name().equals("Jinx"))
        }),
    );
    t.case(
        "chain-inside-none",
        names().where_(|p| {
            p.friends().none(|f| f.friends().some(|g| g.name().equals("Moa")) & f.name().equals("Jinx"))
        }),
    );
}

pub fn where_quantifier_logic(t: &mut Feature) {
    t.case(
        "and-condition",
        names().where_(|p| p.friends().some(|f| f.name().equals("Jinx")) & p.name().equals("Semmy")),
    );
    t.case(
        "or-condition",
        names().where_(|p| p.friends().some(|f| f.name().equals("Jinx")) | p.name().equals("Semmy")),
    );
    t.case(
        "and-quantifier",
        names().where_(|p| p.friends().some(|f| f.name().equals("Jinx")) & p.pets().none(|x| x.is_blank())),
    );
    t.case(
        "and-same-relation",
        names().where_(|p| {
            p.friends().some(|f| f.name().equals("Jinx")) & p.friends().some(|f| f.name().equals("Moa"))
        }),
    );
    t.case(
        "or-quantifier",
        names().where_(|p| {
            p.friends().some(|f| f.name().equals("Jinx")) | p.friends().every(|f| f.name().equals("Moa"))
        }),
    );
    t.case(
        "chain-and",
        names().where_(|p| {
            p.friends().some(|f| f.name().equals("Jinx")) & p.name().equals("Semmy") & p.hobby().equals("Go")
        }),
    );
    t.case(
        "chain-mixed",
        names().where_(|p| {
            let known = p.friends().some(|f| f.name().equals("Jinx")) & p.name().equals("Semmy");
            (known | p.hobby().equals("Go")) & p.pets().some(|x| x.is_iri())
        }),
    );
    t.case(
        "and-pair",
        names().where_(|p| {
            p.friends().some(|f| f.name().equals("Jinx"))
                & (p.name().equals("Semmy") & p.hobby().equals("Go"))
        }),
    );
    t.case(
        "and-chain",
        names().where_(|p| {
            p.friends().some(|f| f.name().equals("Jinx"))
                & (p.pets().some(|x| x.is_iri()) | p.name().equals("Semmy"))
        }),
    );
    t.case(
        "and-computed",
        names().where_(|p| p.friends().some(|f| f.name().equals("Jinx")) & p.name().strlen().gt(3)),
    );
    t.case(
        "not-and",
        names().where_(|p| !(p.friends().some(|f| f.name().equals("Jinx")) & p.name().equals("Semmy"))),
    );
    t.case(
        "not-or",
        names().where_(|p| !(p.friends().none(|f| f.name().equals("Jinx")) | p.name().equals("Semmy"))),
    );
    t.case(
        "not-chain-quantifiers",
        names().where_(|p| !(p.friends().some(|f| f.name().equals("Jinx")) & p.pets().every(|x| x.is_iri()))),
    );
    t.case(
        "not-unwraps",
        names().where_(|p| !(p.friends().some(|f| f.name().equals("Jinx")) & !p.name().equals("Semmy"))),
    );
    t.case(
        "not-chain-three",
        names().where_(|p| {
            !(p.friends().some(|f| f.name().equals("Jinx")) & p.name().equals("Semmy")
                | p.hobby().equals("Go"))
        }),
    );
    t.case(
        "not-twice",
        names().where_(|p| !!(p.friends().some(|f| f.name().equals("Jinx")) & p.name().equals("Semmy"))),
    );
    t.either_order(
        "condition-first",
        names().where_(|p| p.name().equals("Semmy") & p.friends().some(|f| f.name().equals("Jinx"))),
        names().where_(|p| p.friends().some(|f| f.name().equals("Jinx")) & p.name().equals("Semmy")),
    );
    t.either_order(
        "condition-first-or",
        names().where_(|p| p.name().equals("Semmy") | p.friends().some(|f| f.name().equals("Jinx"))),
        names().where_(|p| p.friends().some(|f| f.name().equals("Jinx")) | p.name().equals("Semmy")),
    );
    t.case(
        "and-boolean-property",
        names().where_(|p| p.friends().some(|f| f.name().equals("Jinx")) & p.is_real_person()),
    );
    t.no_compile("and-relation", "a node is no condition");
}

pub fn where_cast(t: &mut Feature) {
    let digits = || Notice::select(|n| n.digits());
    t.case(
        "declaring-shape",
        digits().where_(|n| n.entries().as_::<PressReleaseShape>().status().equals("draft")),
    );
    t.case(
        "quantifier-target",
        digits().where_(|n| n.entries().as_::<PressReleaseShape>().some(|e| e.status().equals("draft"))),
    );
    t.case("path", names().where_(|p| p.pets().as_::<Dog>().guard_dog_level().equals(2)));
    t.case("quantifier", names().where_(|p| p.pets().as_::<Dog>().some(|d| d.guard_dog_level().gt(2))));
    t.case(
        "quantifier-every",
        names().where_(|p| p.pets().as_::<Dog>().every(|d| d.guard_dog_level().equals(2))),
    );
    t.case(
        "quantifier-none",
        names().where_(|p| p.pets().as_::<Dog>().none(|d| d.guard_dog_level().equals(2))),
    );
    t.case("same-shape", names().where_(|p| p.pets().as_::<Pet>().some(|x| x.is_iri())));
    t.case(
        "nested-quantifier",
        names().where_(|p| p.friends().some(|f| f.pets().as_::<Dog>().some(|d| d.guard_dog_level().gt(2)))),
    );
    t.case(
        "inside-quantifier",
        names().where_(|p| p.friends().some(|f| f.first_pet().as_::<Dog>().guard_dog_level().gt(2))),
    );
    t.case(
        "employee",
        Person::select(|p| p.friends().as_::<Employee>().where_(|e| e.department().equals("Sales")).name()),
    );
    t.case(
        "merged",
        names().where_(|p| p.first_pet().as_::<Dog>().guard_dog_level().gt(2) & p.name().equals("Moa")),
    );
    t.case(
        "two-segments",
        names()
            .where_(|p| p.best_friend().as_::<Employee>().first_pet().as_::<Dog>().guard_dog_level().gt(2)),
    );
    t.case(
        "unshaped-relation",
        Article::select(|a| a.title()).where_(|a| a.license().as_::<Topic>().name().equals("CC0")),
    );
    t.case("computed", names().where_(|p| (p.first_pet().as_::<Dog>().guard_dog_level() + 1).gt(2)));
}

pub fn where_existence(t: &mut Feature) {
    t.case("defined", names().where_(|p| p.hobby().is_defined()));
    t.case("not-defined", names().where_(|p| p.hobby().is_not_defined()));
    t.case("relation", names().where_(|p| p.best_friend().is_defined()));
    t.case("relation-not", names().where_(|p| p.best_friend().is_not_defined()));
    t.case("nested", names().where_(|p| p.best_friend().hobby().is_defined()));
    t.case("and", names().where_(|p| p.hobby().is_defined() & p.name().equals("Moa")));
    t.case("or", names().where_(|p| p.hobby().is_not_defined() | p.hobby().equals("Chess")));
}

pub fn where_terms(t: &mut Feature) {
    t.case("subject-iri", names().where_(|p| p.is_iri()));
    t.case("subject-blank", names().where_(|p| p.is_blank()));
    t.case("relation-iri", names().where_(|p| p.best_friend().is_iri()));
    t.case("relation-blank", names().where_(|p| p.best_friend().is_blank()));
    t.case("not", names().where_(|p| !p.is_iri()));
    t.case("string-of-node", names().where_(|p| p.str().starts_with("https://")));
    t.case("string-of-relation", names().where_(|p| p.best_friend().str().contains("p2")));
}

pub fn where_size(t: &mut Feature) {
    t.case("equals", names().where_(|p| p.friends().size().equals(2)));
    t.case("eq", names().where_(|p| p.friends().size().equals(2)));
    t.case("neq", names().where_(|p| p.friends().size().not_equals(2)));
    t.case("not-equals", names().where_(|p| p.friends().size().not_equals(2)));
    t.case("gt", names().where_(|p| p.friends().size().gt(2)));
    t.case("greater-than", names().where_(|p| p.friends().size().gt(2)));
    t.case("gte", names().where_(|p| p.friends().size().gte(2)));
    t.case("greater-than-or-equal", names().where_(|p| p.friends().size().gte(2)));
    t.case("lt", names().where_(|p| p.friends().size().lt(2)));
    t.case("less-than", names().where_(|p| p.friends().size().lt(2)));
    t.case("lte", names().where_(|p| p.friends().size().lte(2)));
    t.case("less-than-or-equal", names().where_(|p| p.friends().size().lte(2)));
    t.case("literal", names().where_(|p| p.nick_names().size().gt(0)));
    t.case("nested", names().where_(|p| p.best_friend().friends().size().gt(1)));
    t.case("in-quantifier", names().where_(|p| p.friends().some(|f| f.friends().size().gt(1))));
    t.case("and", names().where_(|p| p.friends().size().gt(1) & p.name().equals("Moa")));
    t.case("second", names().where_(|p| p.name().equals("Semmy") & p.friends().size().gt(1)));
    t.case("not", names().where_(|p| !p.friends().size().gt(1)));
    t.case("one-of", names().where_(|p| p.friends().size().one_of([1, 2])));
    t.case("not-one-of", names().where_(|p| p.friends().size().not_one_of([1, 2])));
    t.case(
        "one-of-member",
        Metric::select(|m| m.counted()).where_(|m| m.counted().one_of((m.scores().size(), 7))),
    );
    t.case("two-sizes", names().where_(|p| p.friends().size().gt(p.nick_names().size())));
    t.case("against-property", counts().where_(|m| m.scores().size().gt(m.counted())));
    t.case("argument", counts().where_(|m| m.counted().gt(m.scores().size())));
    t.case("argument-equals", counts().where_(|m| m.counted().equals(m.scores().size())));
    t.case("in-filter", Person::select(|p| p.friends().where_(|f| f.friends().size().gt(1)).name()));
    t.case("filtered", names().where_(|p| p.friends().where_(|f| f.name().equals("Moa")).size().gt(1)));
}

pub fn where_special_labels(t: &mut Feature) {
    t.case("type", names().where_(|p| p.label().equals("Moa")));
    t.case("type-property", names().where_(|p| p.type_property().equals(field("Topic"))));
    t.case("count-property", counts().where_(|m| m.counted().gt(1) & m.score().gt(1)));
}

/// The articles of a person, for whom their relation leads the other way.
fn articles(p: &PersonFields) -> ArticleFields<Article, Many> {
    Article::match_(|a| a.author().equals(p))
}

pub fn where_match(t: &mut Feature) {
    t.case("some", names().where_(|p| articles(&p).some_exist()));
    t.case("some-condition", names().where_(|p| articles(&p).some(|a| a.title().equals("Dikes"))));
    t.case("none", names().where_(|p| articles(&p).none_exist()));
    t.case("every", names().where_(|p| articles(&p).every(|a| a.title().equals("Dikes"))));
    t.case("every-node", names().where_(|p| Article::match_all().some(|a| a.title().equals(p.name()))));
    t.case("size", names().where_(|_| Article::match_all().size().gt(1)));
    t.case("filtered-size", names().where_(|p| articles(&p).size().gt(1)));
    t.case(
        "then-relation",
        names().where_(|p| articles(&p).author().friends().some(|f| f.name().equals("Moa"))),
    );
    t.case(
        "cast-relation",
        names().where_(|p| articles(&p).topics().as_::<Topic>().some(|t| t.name().equals("Birds"))),
    );
    t.case(
        "nested",
        names().where_(|p| {
            p.friends().some(|f| {
                Article::match_(|a| a.author().equals(&f) & a.title().equals(p.name())).some_exist()
            })
        }),
    );
    t.case("minus", names().minus(|p| articles(&p).some_exist()));
    t.case("delete", Person::delete_where(|p| articles(&p).none_exist()));
}
