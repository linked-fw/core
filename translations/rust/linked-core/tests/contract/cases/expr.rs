use linked_core::{expr, fields, prelude::*, Field, Select};

use super::entity;
use crate::shapes::*;
use crate::suite::Feature;

fn names() -> Select<Person> {
    Person::select(|p| p.name())
}

/// One computed field of a person, under the name `x`.
fn person(field: impl FnOnce(PersonFields<Person>) -> Field) -> Select<Person> {
    Person::select(field)
}

pub fn expr_arithmetic(t: &mut Feature) {
    t.case("plus", Metric::select(|m| (m.counted() + 1).named("x")));
    t.case("minus", Metric::select(|m| (m.counted() - 1).named("x")));
    t.case("times", Metric::select(|m| (m.counted() * 2.5).named("x")));
    t.case("divide", Metric::select(|m| (m.counted() / 4).named("x")));
    t.case("abs", Metric::select(|m| m.score().abs().named("x")));
    t.case("round", Metric::select(|m| m.score().round().named("x")));
    t.case("ceil", Metric::select(|m| m.score().ceil().named("x")));
    t.case("floor", Metric::select(|m| m.score().floor().named("x")));
    t.case("power", Metric::select(|m| m.counted().pow(3).named("x")));
    t.case("power-one", Metric::select(|m| m.counted().pow(1).named("x")));
    t.case("power-of-computed", Metric::select(|m| (m.counted() + 1).pow(2).named("x")));
    t.case("chain", Metric::select(|m| ((m.counted() + 10) * 2 - 1).named("x")));
    t.case("other-property", Metric::select(|m| (m.score() * m.rating()).named("x")));
    t.case("nested-argument", Metric::select(|m| (m.score() * (m.rating() + 1)).named("x")));
    t.case("nested-path", Article::select(|a| (a.word_count() + a.author().name().len()).named("x")));
    t.case("power-zero", Metric::select(|m| m.counted().pow(0).named("x")));
    t.no_compile("power-fraction", "an exponent is a whole number, `u32`");
    t.case("power-large", Metric::select(|m| m.counted().pow(21).named("x")));
}

pub fn expr_compare(t: &mut Feature) {
    t.case("equals", person(|p| p.name().eq("Moa").named("isMoa")));
    t.case("node-equals", person(|p| p.best_friend().eq(entity("p3")).named("isBest")));
    t.case("neq", Metric::select(|m| m.counted().ne(1).named("x")));
    t.case("gt", Metric::select(|m| m.counted().gt(1).named("x")));
    t.case("gte", Metric::select(|m| m.counted().ge(1).named("x")));
    t.case("lt", Metric::select(|m| m.counted().lt(1).named("x")));
    t.case("lte", Metric::select(|m| m.counted().le(1).named("x")));
    t.case("one-of", person(|p| p.hobby().is_in(["Chess", "Go"]).named("x")));
    t.case("not-one-of", person(|p| p.hobby().not_in(["Chess"]).named("x")));
    t.case(
        "and-or-not",
        person(|p| {
            let active = p.hobby().eq("Go") | p.is_real_person().eq(true);
            (!(p.name().eq("Moa") & active)).named("x")
        }),
    );
    t.case(
        "boolean-logic",
        Person::select(|p| fields! { x: p.is_real_person() & p.name().eq("Moa"), y: !p.is_real_person() }),
    );
}

pub fn expr_string(t: &mut Feature) {
    t.case("concat", person(|p| p.name().concat([" says hello"]).named("x")));
    t.case("concat-many", person(|p| p.name().concat((" (", p.hobby(), ")")).named("x")));
    t.case("contains", names().filter(|p| p.name().contains("em")));
    t.case("starts-with", names().filter(|p| p.name().starts_with("S")));
    t.case("ends-with", names().filter(|p| p.name().ends_with("y")));
    t.case("contains-path", names().filter(|p| p.name().contains(p.hobby())));
    t.case("substr", person(|p| p.name().substr(2).named("x")));
    t.case("substr-length", person(|p| p.name().substr_len(2, 3).named("x")));
    t.case("before", person(|p| p.name().before(" ").named("x")));
    t.case("after", person(|p| p.name().after(" ").named("x")));
    t.case("replace", person(|p| p.name().replace("a", "b").named("x")));
    t.case("replace-flags", person(|p| p.name().replace_with_flags("^A", "b", "i").named("x")));
    t.case("replace-empty-flags", person(|p| p.name().replace_with_flags("a", "b", "").named("x")));
    t.case("matches", names().filter(|p| p.name().matches("^S.*y$")));
    t.case("matches-flags", names().filter(|p| p.name().matches_with_flags("^s", "ims")));
    t.case("ucase", person(|p| p.name().to_uppercase().named("x")));
    t.case("lcase", person(|p| p.name().to_lowercase().named("x")));
    t.case("strlen", person(|p| p.name().len().named("x")));
    t.case("encode-for-uri", person(|p| p.name().encode_for_uri().named("x")));
    t.case("bad-flag", names().filter(|p| p.name().matches_with_flags("a", "g")));
    t.case("bad-replace-flag", person(|p| p.name().replace_with_flags("a", "b", "x").named("x")));
}

pub fn expr_date(t: &mut Feature) {
    t.case("year", person(|p| p.birth_date().year().named("x")));
    t.case("month", person(|p| p.birth_date().month().named("x")));
    t.case("day", person(|p| p.birth_date().day().named("x")));
    t.case("hours", person(|p| p.birth_date().hours().named("x")));
    t.case("minutes", person(|p| p.birth_date().minutes().named("x")));
    t.case("seconds", person(|p| p.birth_date().seconds().named("x")));
    t.case("timezone", person(|p| p.birth_date().timezone().named("x")));
    t.case("tz", person(|p| p.birth_date().tz().named("x")));
    t.case("date-property", Metric::select(|m| m.joined_on().year().named("x")));
    t.case("where", names().filter(|p| p.birth_date().year().ge(2000)));
}

pub fn expr_null(t: &mut Feature) {
    t.case("defined", person(|p| p.hobby().is_defined().named("x")));
    t.case("not-defined", person(|p| p.hobby().is_not_defined().named("x")));
    t.case(
        "relation-defined",
        Person::select(|p| {
            fields! { x: p.best_friend().is_defined(), y: p.best_friend().is_not_defined() }
        }),
    );
    t.case("default", person(|p| p.hobby().default_to("none").named("x")));
    t.case("default-path", person(|p| p.hobby().default_to(p.name()).named("x")));
    t.case("default-where", names().filter(|p| p.hobby().default_to("none").eq("none")));
}

pub fn expr_type(t: &mut Feature) {
    t.case("str", Metric::select(|m| m.counted().str().named("x")));
    t.case("str-node", Person::select(|p| fields! { x: p.str(), y: p.best_friend().str() }));
    t.case("iri", person(|p| p.name().iri().named("x")));
    t.case(
        "is-iri",
        Person::select(|p| fields! { x: p.name().is_iri(), y: p.is_iri(), z: p.best_friend().is_iri() }),
    );
    t.case(
        "is-blank",
        Person::select(|p| {
            fields! { x: p.name().is_blank(), y: p.is_blank(), z: p.best_friend().is_blank() }
        }),
    );
    t.case("is-literal", person(|p| p.name().is_literal().named("x")));
    t.case("is-numeric", Metric::select(|m| m.counted().is_numeric().named("x")));
    t.case("lang", person(|p| p.name().lang().named("x")));
    t.case("datatype", Metric::select(|m| m.counted().datatype().named("x")));
    t.case("lang-where", names().filter(|p| p.name().lang().eq("en")));
}

pub fn expr_hash(t: &mut Feature) {
    t.case("md5", person(|p| p.name().md5().named("x")));
    t.case("sha256", person(|p| p.name().sha256().named("x")));
    t.case("sha512", person(|p| p.name().sha512().named("x")));
}

pub fn expr_functions(t: &mut Feature) {
    t.case("now", Person::select(|p| fields! { name: p.name(), at: expr::now() }));
    t.case("now-where", names().filter(|p| p.birth_date().lt(expr::now())));
    t.case(
        "concat",
        person(|p| expr::concat((p.name().str(), " & ", p.best_friend().name().to_uppercase())).named("x")),
    );
    t.case(
        "first-defined",
        person(|p| expr::first_defined((p.hobby().str(), p.name().str(), "Unknown")).named("x")),
    );
    t.case("if-then", person(|p| expr::if_then(p.name().eq("Moa"), "yes", "no").named("x")));
    t.case(
        "if-then-nested",
        Metric::select(|m| {
            let some = expr::if_then(m.counted().gt(5), 1, 0);
            expr::if_then(m.counted().gt(10), m.counted() - 10, some).named("x")
        }),
    );
    t.case(
        "if-then-where",
        names().filter(|p| expr::if_then(p.name().eq("Quinn"), "quinn", p.hobby().str()).eq("quinn")),
    );
    t.case("not", person(|p| (!p.name().eq("Moa")).named("x")));
    t.case("count", person(|_| expr::count().named("n")));
    t.case("concat-one", person(|p| expr::concat([p.name().str()]).named("x")));
    t.case("first-defined-one", person(|p| expr::first_defined([p.name().str()]).named("x")));
}

pub fn expr_aggregates(t: &mut Feature) {
    t.case("count-distinct", person(|p| p.hobby().count_distinct().named("x")));
    t.case("count-distinct-relation", person(|p| p.best_friend().count_distinct().named("x")));
    t.case("min", person(|p| p.nick_names().min().named("first")));
    t.case("max", Metric::select(|m| m.scores().max().named("best")));
    t.case("min-max", Metric::select(|m| fields! { low: m.scores().min(), high: m.scores().max() }));
    t.case("min-single", Metric::select(|m| m.score().min().named("x")));
    t.case("subselect", Person::select(|p| p.friends().select(|f| f.nick_names().min().named("first"))));
    t.case("where", Metric::select(|m| m.counted()).filter(|m| m.scores().max().gt(10)));
    t.case("arithmetic", Metric::select(|m| (m.scores().max() - m.scores().min()).round().named("spread")));
    t.case(
        "arithmetic-all",
        Metric::select(|m| {
            let best = m.scores().max();
            fields! {
                a: best.clone() + 1,
                b: best.clone() * 2,
                c: best.clone() / 2,
                d: best.abs(),
                e: best.ceil(),
                f: best.floor(),
            }
        }),
    );
}

pub fn expr_fields(t: &mut Feature) {
    t.case("unnamed", Person::select(|p| p.name().len()));
    t.case("unnamed-list", Person::select(|p| (p.name(), p.name().len(), p.hobby().to_uppercase())));
    t.case("named", Person::select(|p| fields! { name: p.name(), len: p.name().len() }));
    t.case("nested-path", person(|p| p.best_friend().name().to_uppercase().named("x")));
    t.case(
        "subselect",
        Person::select(|p| p.friends().select(|f| fields! { name: f.name(), len: f.name().len() })),
    );
    t.case("subselect-list", Person::select(|p| p.friends().select(|f| (f.name(), f.name().len()))));
    t.case(
        "subselect-deep",
        Person::select(|p| {
            p.friends().select(|f| f.best_friend().select(|b| b.name().concat(["!"]).named("x")))
        }),
    );
    t.case("cast", person(|p| (p.first_pet().cast::<Dog>().guard_dog_level() + 1).named("x")));
    t.case("sort-cast", names().order_by(|p| p.first_pet().cast::<Dog>().guard_dog_level() + 1));
}

pub fn expr_where(t: &mut Feature) {
    t.case("length", names().filter(|p| p.name().len().gt(5)));
    t.case("equals", names().filter(|p| p.name().to_lowercase().eq("moa")));
    t.case("right-side", names().filter(|p| p.name().eq(p.hobby().to_uppercase())));
    t.case("and-two", names().filter(|p| p.name().len().gt(5) & p.name().len().lt(20)));
    t.case("and-mixed", names().filter(|p| p.name().eq("Bob") & p.name().len().gt(3)));
    t.case("or-mixed", names().filter(|p| p.name().len().gt(3) | p.name().eq("Bob")));
    t.case("chain", names().filter(|p| p.name().substr_len(1, 1).to_uppercase().eq("S")));
    t.case("nested", names().filter(|p| p.best_friend().name().len().gt(3)));
    t.case("not", names().filter(|p| !p.name().contains("x")));
    t.case("compare-computed", names().filter(|p| p.name().len().gt(p.hobby().len())));
}
