use linked_core::{prelude::*, DateTime, Select};

use super::{day, entity, time};
use crate::shapes::*;
use crate::suite::Feature;

fn names() -> Select<Person> {
    Person::select(|p| p.name())
}

fn counts() -> Select<Metric> {
    Metric::select(|m| m.counted())
}

pub fn where_equals(t: &mut Feature) {
    let digits = || Notice::select(|n| n.digits());
    t.case("literal-by-node-kind", digits().filter(|n| n.subtitle().literal().eq("x")));
    t.case("literal-by-node-kind-number", digits().filter(|n| n.subtitle().literal().eq(3)));
    t.case("literal-by-node-kind-set", digits().filter(|n| n.remarks().literal().eq("x")));
    t.case("date-with-time", counts().filter(|m| m.joined_on().eq(time("2024-12-31T14:30:00Z"))));
    t.case("string", names().filter(|p| p.name().eq("Semmy")));
    t.case("integer", counts().filter(|m| m.counted().eq(42)));
    t.case("decimal", Metric::select(|m| m.score()).filter(|m| m.score().eq(1.5)));
    t.case("boolean", names().filter(|p| p.is_real_person().eq(true)));
    t.case("boolean-false", names().filter(|p| p.is_real_person().eq(false)));
    t.case("date-time", names().filter(|p| p.birth_date().eq(time("1990-05-17T08:30:15.250Z"))));
    t.case("date", counts().filter(|m| m.joined_on().eq(day("2020-06-15"))));
    t.case("node", names().filter(|p| p.best_friend().eq(entity("p3"))));
    t.case("subject", names().filter(|p| p.eq(entity("p1"))));
    t.case("nested", names().filter(|p| p.best_friend().name().eq("Moa")));
    t.case("nested-node", names().filter(|p| p.best_friend().best_friend().eq(entity("p3"))));
    t.case("empty-string", names().filter(|p| p.name().eq("")));
    t.case("path", names().filter(|p| p.name().eq(p.hobby())));
    t.case("path-nested", names().filter(|p| p.name().eq(p.best_friend().name())));
    t.case("eq", counts().filter(|m| m.counted().eq(42)));
    t.case("complex-path", PathNode::select(|n| n.friend_name()).filter(|n| n.friend_name().eq("Bea")));
    t.case("cast", names().filter(|p| p.first_pet().cast::<Dog>().guard_dog_level().eq(3)));
    t.no_compile("node-invalid", "a node is compared with an IRI or a context, not with text");
}

pub fn where_implicit_some(t: &mut Feature) {
    let titles = || Article::select(|a| a.title());
    t.case("untyped-relation", titles().filter(|a| a.sources().eq(field("Archive"))));
    t.case("literal-set", names().filter(|p| p.nick_names().eq("Sem")));
    t.case("through-relation", names().filter(|p| p.friends().name().eq("Moa")));
    t.case("through-two", names().filter(|p| p.friends().friends().name().eq("Moa")));
    t.case("relation-set", names().filter(|p| p.friends().eq(entity("p2"))));
    t.case("relation-set-not", names().filter(|p| !p.friends().eq(entity("p2"))));
    t.case("nested-relation-set", names().filter(|p| p.best_friend().friends().eq(entity("p2"))));
}

pub fn where_compare(t: &mut Feature) {
    let millennium: DateTime = day("2000-01-01").into();
    // Core has two names for each comparison; the pairs are one method here.
    t.case("neq", counts().filter(|m| m.counted().ne(1)));
    t.case("not-equals", counts().filter(|m| m.counted().ne(1)));
    t.case("neq-string", names().filter(|p| p.name().ne("Alice")));
    t.case("neq-boolean", names().filter(|p| p.is_real_person().ne(true)));
    t.case("gt", counts().filter(|m| m.counted().gt(1)));
    t.case("greater-than", counts().filter(|m| m.counted().gt(1)));
    t.case("gte", counts().filter(|m| m.counted().ge(1)));
    t.case("greater-than-or-equal", counts().filter(|m| m.counted().ge(1)));
    t.case("lt", counts().filter(|m| m.counted().lt(1)));
    t.case("less-than", counts().filter(|m| m.counted().lt(1)));
    t.case("lte", counts().filter(|m| m.counted().le(1)));
    t.case("less-than-or-equal", counts().filter(|m| m.counted().le(1)));
    t.case("date", names().filter(|p| p.birth_date().gt(millennium)));
    t.case("string", names().filter(|p| p.name().lt("M")));
    t.case("string-gt", names().filter(|p| p.name().gt("M")));
    t.case("string-gte", names().filter(|p| p.name().ge("M")));
    t.case("string-lte", names().filter(|p| p.name().le("M")));
    t.case("date-gte", names().filter(|p| p.birth_date().ge(millennium)));
    t.case("path", counts().filter(|m| m.score().gt(m.rating())));
    t.case("nested", names().filter(|p| p.best_friend().birth_date().le(millennium)));
    t.case("range", counts().filter(|m| m.counted().ge(1) & m.counted().lt(10)));
}

pub fn where_one_of(t: &mut Feature) {
    t.case(
        "nodes-and-literals",
        Notice::select(|n| n.digits()).filter(|n| n.about().literal().is_in(("x", field("About")))),
    );
    t.case("strings", names().filter(|p| p.hobby().is_in(["Chess", "Go"])));
    t.case("not-strings", names().filter(|p| p.hobby().not_in(["Golf"])));
    t.case("numbers", counts().filter(|m| m.counted().is_in((1, 2, 3.5))));
    t.case("dates", names().filter(|p| p.birth_date().is_in([day("2000-01-01"), day("2001-01-01")])));
    t.case("nodes", names().filter(|p| p.best_friend().is_in([entity("p1"), entity("p2")])));
    t.case("not-nodes", names().filter(|p| p.best_friend().not_in([entity("p1")])));
    t.case("subject", names().filter(|p| p.is_in([entity("p1"), entity("p2")])));
    t.case("subject-not", names().filter(|p| p.not_in([entity("p1")])));
    t.case("computed-members", names().filter(|p| p.name().is_in((p.hobby().str(), "Moa"))));
    t.case("empty", names().filter(|p| p.hobby().is_in(Vec::<String>::new())));
    t.case("computed", names().filter(|p| p.name().to_lowercase().is_in(["moa", "jinx"])));
    t.case("computed-not", names().filter(|p| p.name().to_lowercase().not_in(["moa"])));
    t.case("negated", names().filter(|p| !p.hobby().is_in(["Chess"])));
    t.case("node-paths", names().filter(|p| p.best_friend().is_in((p.first_pet(), p))));
}

pub fn where_logic(t: &mut Feature) {
    t.case("and", names().filter(|p| p.name().eq("Moa") & p.hobby().eq("Jogging")));
    t.case("and-operators", counts().filter(|m| m.counted().gt(1) & m.rating().le(4.5)));
    t.case("and-same-key", names().filter(|p| p.name().eq("Moa") & p.name().ne("Jinx")));
    t.case(
        "and-three",
        names().filter(|p| p.name().eq("Moa") & p.hobby().eq("Go") & p.is_real_person().eq(true)),
    );
    t.case(
        "and-four",
        names().filter(|p| {
            p.name().eq("Moa")
                & p.hobby().eq("Go")
                & p.is_real_person().eq(true)
                & p.best_friend().eq(entity("p1"))
        }),
    );
    t.case(
        "and-right-nested",
        names().filter(|p| p.name().eq("Moa") & (p.hobby().eq("Go") & p.is_real_person().eq(true))),
    );
    t.case(
        "and-pairs",
        names().filter(|p| {
            (p.name().eq("Moa") & p.hobby().eq("Go"))
                & (p.best_friend().name().eq("Jinx") & p.is_real_person().eq(true))
        }),
    );
    t.case("or", names().filter(|p| p.name().eq("Moa") | p.hobby().eq("Jogging")));
    t.case("or-three", names().filter(|p| p.name().eq("Moa") | p.name().eq("Jinx") | p.name().eq("Quinn")));
    t.case(
        "or-then-and",
        names().filter(|p| (p.name().eq("Jinx") | p.hobby().eq("Go")) & p.is_real_person().eq(true)),
    );
    t.case(
        "or-of-ands",
        names().filter(|p| {
            p.name().eq("Jinx") & p.hobby().eq("Go") | p.name().eq("Moa") & p.hobby().eq("Chess")
        }),
    );
    t.case("not", names().filter(|p| !p.name().eq("Moa")));
    t.case("not-function", names().filter(|p| !p.name().eq("Moa")));
    t.case("not-and", names().filter(|p| !(p.name().eq("Moa") & p.hobby().eq("Go"))));
    t.case("not-or", names().filter(|p| !(p.name().eq("Moa") | p.hobby().eq("Go"))));
    t.case("not-inside-and", names().filter(|p| p.name().eq("Moa") & !p.hobby().eq("Go")));
    t.case(
        "or-inside-and",
        names().filter(|p| p.name().eq("Moa") & (p.hobby().eq("Go") | p.hobby().eq("Chess"))),
    );
    t.case("double-not", names().filter(|p| !!p.name().eq("Moa")));
    t.case("boolean-property", names().filter(|p| p.is_real_person() & p.name().eq("Moa")));
    t.case("boolean-property-not", names().filter(|p| !p.is_real_person()));
    t.case("boolean-property-or", names().filter(|p| p.is_real_person() | p.name().eq("Moa")));
}

pub fn where_quantifiers(t: &mut Feature) {
    let titles = || Article::select(|a| a.title());
    t.case("untyped-relation", titles().filter(|a| a.sources().any(|s| s.label().eq("Archive"))));
    t.case("untyped-relation-none", titles().filter(|a| a.sources().none(|s| s.label().eq("Archive"))));
    t.case("some", names().filter(|p| p.friends().any(|f| f.name().eq("Moa"))));
    t.case("every", names().filter(|p| p.friends().all(|f| f.name().eq("Moa"))));
    t.case("none", names().filter(|p| p.friends().none(|f| f.hobby().eq("Chess"))));
    t.case("some-and", names().filter(|p| p.friends().any(|f| f.name().eq("Moa") & f.hobby().eq("Go"))));
    t.case("every-or", names().filter(|p| p.friends().all(|f| f.name().eq("Moa") | f.name().eq("Jinx"))));
    t.case("nested-path", names().filter(|p| p.best_friend().friends().any(|f| f.name().eq("Moa"))));
    t.case("set-of-set", names().filter(|p| p.friends().friends().any(|f| f.name().eq("Moa"))));
    t.case("member-path", names().filter(|p| p.friends().any(|f| f.best_friend().name().eq("Moa"))));
    t.case("member-itself", names().filter(|p| p.friends().any(|f| f.eq(entity("p2")))));
    t.case("member-one-of", names().filter(|p| p.friends().any(|f| f.is_in([entity("p2"), entity("p3")]))));
    t.case("member-defined", names().filter(|p| p.friends().all(|f| f.hobby().is_defined())));
    t.case("comparison", names().filter(|p| p.friends().any(|f| f.birth_date().lt(day("2000-01-01")))));
    t.case("outer-path", names().filter(|p| p.friends().any(|f| f.name().eq(p.best_friend().name()))));
    t.case(
        "two-of-the-member",
        names().filter(|p| p.friends().any(|f| f.name().eq("Moa") & f.name().eq(f.hobby()))),
    );
    t.case("some-not", names().filter(|p| !p.friends().any(|f| f.hobby().eq("Chess"))));
    t.case("none-not", names().filter(|p| !p.friends().none(|f| f.hobby().eq("Chess"))));
    t.case("every-not", names().filter(|p| !p.friends().all(|f| f.hobby().eq("Chess"))));
    t.case("some-of-not", names().filter(|p| p.friends().any(|f| !f.hobby().eq("Chess"))));
    t.case("none-of-not", names().filter(|p| p.friends().none(|f| !f.hobby().eq("Chess"))));
    t.case("every-of-not", names().filter(|p| p.friends().all(|f| !f.hobby().eq("Chess"))));
    t.case("in-expression", names().filter(|p| p.friends().any(|f| f.name().len().gt(3))));
    t.no_compile("not-a-condition", "a text property is no condition");
}

pub fn where_quantifier_nesting(t: &mut Feature) {
    t.case("some-some", names().filter(|p| p.friends().any(|f| f.friends().any(|g| g.name().eq("Moa")))));
    t.case("some-none", names().filter(|p| p.friends().any(|f| f.friends().none(|g| g.name().eq("Moa")))));
    t.case("some-every", names().filter(|p| p.friends().any(|f| f.friends().all(|g| g.name().eq("Moa")))));
    t.case("every-some", names().filter(|p| p.friends().all(|f| f.friends().any(|g| g.name().eq("Moa")))));
    t.case("every-none", names().filter(|p| p.friends().all(|f| f.friends().none(|g| g.name().eq("Moa")))));
    t.case("every-every", names().filter(|p| p.friends().all(|f| f.friends().all(|g| g.name().eq("Moa")))));
    t.case("none-some", names().filter(|p| p.friends().none(|f| f.friends().any(|g| g.name().eq("Moa")))));
    t.case("none-none", names().filter(|p| p.friends().none(|f| f.friends().none(|g| g.name().eq("Moa")))));
    t.case("none-every", names().filter(|p| p.friends().none(|f| f.friends().all(|g| g.name().eq("Moa")))));
    t.case(
        "three",
        names().filter(|p| p.friends().any(|f| f.friends().any(|g| g.pets().any(|x| x.is_iri())))),
    );
    t.case(
        "chain-inside",
        names()
            .filter(|p| p.friends().any(|f| f.friends().any(|g| g.name().eq("Moa")) & f.name().eq("Jinx"))),
    );
    t.case(
        "chain-inside-every",
        names()
            .filter(|p| p.friends().all(|f| f.friends().any(|g| g.name().eq("Moa")) | f.name().eq("Jinx"))),
    );
    t.case(
        "chain-inside-none",
        names()
            .filter(|p| p.friends().none(|f| f.friends().any(|g| g.name().eq("Moa")) & f.name().eq("Jinx"))),
    );
}

pub fn where_quantifier_logic(t: &mut Feature) {
    t.case(
        "and-condition",
        names().filter(|p| p.friends().any(|f| f.name().eq("Jinx")) & p.name().eq("Semmy")),
    );
    t.case(
        "or-condition",
        names().filter(|p| p.friends().any(|f| f.name().eq("Jinx")) | p.name().eq("Semmy")),
    );
    t.case(
        "and-quantifier",
        names().filter(|p| p.friends().any(|f| f.name().eq("Jinx")) & p.pets().none(|x| x.is_blank())),
    );
    t.case(
        "and-same-relation",
        names()
            .filter(|p| p.friends().any(|f| f.name().eq("Jinx")) & p.friends().any(|f| f.name().eq("Moa"))),
    );
    t.case(
        "or-quantifier",
        names()
            .filter(|p| p.friends().any(|f| f.name().eq("Jinx")) | p.friends().all(|f| f.name().eq("Moa"))),
    );
    t.case(
        "chain-and",
        names()
            .filter(|p| p.friends().any(|f| f.name().eq("Jinx")) & p.name().eq("Semmy") & p.hobby().eq("Go")),
    );
    t.case(
        "chain-mixed",
        names().filter(|p| {
            let known = p.friends().any(|f| f.name().eq("Jinx")) & p.name().eq("Semmy");
            (known | p.hobby().eq("Go")) & p.pets().any(|x| x.is_iri())
        }),
    );
    t.case(
        "and-pair",
        names().filter(|p| {
            p.friends().any(|f| f.name().eq("Jinx")) & (p.name().eq("Semmy") & p.hobby().eq("Go"))
        }),
    );
    t.case(
        "and-chain",
        names().filter(|p| {
            p.friends().any(|f| f.name().eq("Jinx")) & (p.pets().any(|x| x.is_iri()) | p.name().eq("Semmy"))
        }),
    );
    t.case(
        "and-computed",
        names().filter(|p| p.friends().any(|f| f.name().eq("Jinx")) & p.name().len().gt(3)),
    );
    t.case("not-and", names().filter(|p| !(p.friends().any(|f| f.name().eq("Jinx")) & p.name().eq("Semmy"))));
    t.case("not-or", names().filter(|p| !(p.friends().none(|f| f.name().eq("Jinx")) | p.name().eq("Semmy"))));
    t.case(
        "not-chain-quantifiers",
        names().filter(|p| !(p.friends().any(|f| f.name().eq("Jinx")) & p.pets().all(|x| x.is_iri()))),
    );
    t.case(
        "not-unwraps",
        names().filter(|p| !(p.friends().any(|f| f.name().eq("Jinx")) & !p.name().eq("Semmy"))),
    );
    t.case(
        "not-chain-three",
        names().filter(|p| {
            !(p.friends().any(|f| f.name().eq("Jinx")) & p.name().eq("Semmy") | p.hobby().eq("Go"))
        }),
    );
    t.case(
        "not-twice",
        names().filter(|p| !!(p.friends().any(|f| f.name().eq("Jinx")) & p.name().eq("Semmy"))),
    );
    t.either_order(
        "condition-first",
        names().filter(|p| p.name().eq("Semmy") & p.friends().any(|f| f.name().eq("Jinx"))),
        names().filter(|p| p.friends().any(|f| f.name().eq("Jinx")) & p.name().eq("Semmy")),
    );
    t.either_order(
        "condition-first-or",
        names().filter(|p| p.name().eq("Semmy") | p.friends().any(|f| f.name().eq("Jinx"))),
        names().filter(|p| p.friends().any(|f| f.name().eq("Jinx")) | p.name().eq("Semmy")),
    );
}

pub fn where_cast(t: &mut Feature) {
    let digits = || Notice::select(|n| n.digits());
    t.case(
        "declaring-shape",
        digits().filter(|n| n.entries().cast::<PressReleaseShape>().status().eq("draft")),
    );
    t.case(
        "quantifier-target",
        digits().filter(|n| n.entries().cast::<PressReleaseShape>().any(|e| e.status().eq("draft"))),
    );
    t.case("path", names().filter(|p| p.pets().cast::<Dog>().guard_dog_level().eq(2)));
    t.case("quantifier", names().filter(|p| p.pets().cast::<Dog>().any(|d| d.guard_dog_level().gt(2))));
    t.case("quantifier-every", names().filter(|p| p.pets().cast::<Dog>().all(|d| d.guard_dog_level().eq(2))));
    t.case("quantifier-none", names().filter(|p| p.pets().cast::<Dog>().none(|d| d.guard_dog_level().eq(2))));
    t.case("same-shape", names().filter(|p| p.pets().cast::<Pet>().any(|x| x.is_iri())));
    t.case(
        "nested-quantifier",
        names().filter(|p| p.friends().any(|f| f.pets().cast::<Dog>().any(|d| d.guard_dog_level().gt(2)))),
    );
    t.case(
        "inside-quantifier",
        names().filter(|p| p.friends().any(|f| f.first_pet().cast::<Dog>().guard_dog_level().gt(2))),
    );
    t.case(
        "employee",
        Person::select(|p| p.friends().cast::<Employee>().filter(|e| e.department().eq("Sales")).name()),
    );
    t.case(
        "merged",
        names().filter(|p| p.first_pet().cast::<Dog>().guard_dog_level().gt(2) & p.name().eq("Moa")),
    );
    t.case(
        "two-segments",
        names()
            .filter(|p| p.best_friend().cast::<Employee>().first_pet().cast::<Dog>().guard_dog_level().gt(2)),
    );
    t.case(
        "unshaped-relation",
        Article::select(|a| a.title()).filter(|a| a.license().cast::<Topic>().name().eq("CC0")),
    );
    t.case("computed", names().filter(|p| (p.first_pet().cast::<Dog>().guard_dog_level() + 1).gt(2)));
}

pub fn where_existence(t: &mut Feature) {
    t.case("defined", names().filter(|p| p.hobby().is_defined()));
    t.case("not-defined", names().filter(|p| p.hobby().is_not_defined()));
    t.case("relation", names().filter(|p| p.best_friend().is_defined()));
    t.case("relation-not", names().filter(|p| p.best_friend().is_not_defined()));
    t.case("nested", names().filter(|p| p.best_friend().hobby().is_defined()));
    t.case("and", names().filter(|p| p.hobby().is_defined() & p.name().eq("Moa")));
    t.case("or", names().filter(|p| p.hobby().is_not_defined() | p.hobby().eq("Chess")));
}

pub fn where_terms(t: &mut Feature) {
    t.case("subject-iri", names().filter(|p| p.is_iri()));
    t.case("subject-blank", names().filter(|p| p.is_blank()));
    t.case("relation-iri", names().filter(|p| p.best_friend().is_iri()));
    t.case("relation-blank", names().filter(|p| p.best_friend().is_blank()));
    t.case("not", names().filter(|p| !p.is_iri()));
    t.case("string-of-node", names().filter(|p| p.str().starts_with("https://")));
    t.case("string-of-relation", names().filter(|p| p.best_friend().str().contains("p2")));
}

pub fn where_size(t: &mut Feature) {
    t.case("equals", names().filter(|p| p.friends().count().eq(2)));
    t.case("eq", names().filter(|p| p.friends().count().eq(2)));
    t.case("neq", names().filter(|p| p.friends().count().ne(2)));
    t.case("not-equals", names().filter(|p| p.friends().count().ne(2)));
    t.case("gt", names().filter(|p| p.friends().count().gt(2)));
    t.case("greater-than", names().filter(|p| p.friends().count().gt(2)));
    t.case("gte", names().filter(|p| p.friends().count().ge(2)));
    t.case("greater-than-or-equal", names().filter(|p| p.friends().count().ge(2)));
    t.case("lt", names().filter(|p| p.friends().count().lt(2)));
    t.case("less-than", names().filter(|p| p.friends().count().lt(2)));
    t.case("lte", names().filter(|p| p.friends().count().le(2)));
    t.case("less-than-or-equal", names().filter(|p| p.friends().count().le(2)));
    t.case("literal", names().filter(|p| p.nick_names().count().gt(0)));
    t.case("nested", names().filter(|p| p.best_friend().friends().count().gt(1)));
    t.case("in-quantifier", names().filter(|p| p.friends().any(|f| f.friends().count().gt(1))));
    t.case("and", names().filter(|p| p.friends().count().gt(1) & p.name().eq("Moa")));
}

pub fn where_special_labels(t: &mut Feature) {
    t.case("type", names().filter(|p| p.label().eq("Moa")));
    t.case("type-property", names().filter(|p| p.type_property().eq(field("Topic"))));
    t.case("count-property", counts().filter(|m| m.counted().gt(1) & m.score().gt(1)));
}
