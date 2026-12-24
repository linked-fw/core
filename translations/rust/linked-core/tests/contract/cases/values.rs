use linked_core::prelude::*;

use super::{day, entity, time};
use crate::shapes::*;
use crate::suite::Feature;

pub fn values_numbers(t: &mut Feature) {
    t.case("integer", Metric::create(|m| (m.counted().set(1), m.score().set(1.0))));
    t.case("negative", Metric::create(|m| (m.counted().set(-17), m.score().set(-0.25))));
    // The digits of pi that a double holds, as the contract has them.
    let pi = std::f64::consts::PI;
    t.case("decimal", Metric::create(|m| (m.score().set(0.1), m.rating().set(pi))));
    t.case("sum", Metric::create(|m| m.score().set(0.1 + 0.2)));
    t.case(
        "large",
        Metric::create(|m| {
            (m.rating().set(100_000_000_000_000_000_000.0), m.score().set(1.2345678901234568e20))
        }),
    );
    t.case("exponent", Metric::create(|m| (m.rating().set(1e21), m.score().set(1.5e300))));
    t.case("small", Metric::create(|m| (m.rating().set(0.000001), m.score().set(0.00000123))));
    t.case("small-exponent", Metric::create(|m| (m.rating().set(1e-7), m.score().set(1.5e-10))));
    t.case("negative-zero", Metric::create(|m| m.score().set(-0.0)));
    t.case("max-safe", Metric::create(|m| m.views().set(9_007_199_254_740_991_i64)));
    t.case("where", Metric::select(|m| m.counted()).where_(|m| m.rating().gt(1e21) & m.score().lt(1e-7)));
    t.case("double-extremes", Metric::create(|m| (m.rating().set(f64::MAX), m.score().set(5e-324))));
}

pub fn values_strings(t: &mut Feature) {
    t.case("quotes", Person::create(|p| p.name().set(r#"Say "hi" \ bye"#)));
    t.case("control", Person::create(|p| p.name().set("a\nb\tc\rd\u{8}e\u{c}f\u{0}g\u{1f}h\u{7f}i")));
    t.case("unicode", Person::create(|p| (p.name().set("Zoë Größe 日本語 ñ"), p.hobby().set("🎻🧗🏽"))));
    t.case("line-separators", Person::create(|p| p.name().set("a\u{2028}b\u{2029}c")));
    t.case("slash-html", Person::create(|p| p.name().set("</script> & <b>'x'</b>")));
    t.cannot("lone-surrogate", "a Rust string is valid Unicode");
    t.case("empty", Person::create(|p| p.name().set("")));
    t.case("where", Person::select(|p| p.name()).where_(|p| p.name().equals("\"Zoë\"\n")));
    t.case("looks-like-iri", Person::create(|p| p.name().set("https://example.org/x")));
    t.case("looks-like-tag", Person::create(|p| p.name().set("@id")));
}

pub fn values_dates(t: &mut Feature) {
    t.case("midnight", Person::create(|p| p.birth_date().set(day("2020-01-01"))));
    t.case("milliseconds", Person::create(|p| p.birth_date().set(time("2020-02-29T23:59:59.007Z"))));
    t.case("offset", Person::create(|p| p.birth_date().set(time("2020-01-01T00:30:00+02:00"))));
    t.case("before-epoch", Person::create(|p| p.birth_date().set(time("1899-12-31T12:00:00Z"))));
    t.case("early-year", Person::create(|p| p.birth_date().set(time("0099-03-01T00:00:00Z"))));
    t.case("date-only-datatype", Metric::create(|m| m.joined_on().set(day("2024-12-31"))));
    t.untyped("date-only-with-time", Metric::create(|m| m.joined_on().set(time("2024-12-31T14:30:00Z"))));
    t.case("time", Article::update(|a| a.embargo().set("14:30:00.250Z")).for_(entity("a1")));
}

pub fn values_booleans(t: &mut Feature) {
    t.case("true", Person::create(|p| p.is_real_person().set(true)));
    t.case("false", Person::create(|p| p.is_real_person().set(false)));
}
