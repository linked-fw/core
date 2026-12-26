use linked_core::{expr, fields, prelude::*, Extension, Iri};

use super::entity;
use crate::shapes::*;
use crate::suite::{Feature, Registered};

pub fn extensions_calls(t: &mut Feature) {
    let names = || Booking::select(|b| b.name());
    let busy = || names().where_(|b| b.during().overlaps(Span(1, 5)));
    t.case("field", Booking::select(|b| b.during().measure().named("long")));
    t.case("chain", Booking::select(|b| b.during().widen(2).measure().round().named("long")));
    t.case("condition", busy());
    t.case("comparison", names().where_(|b| b.during().measure().gt(3)));
    t.case("equals", names().where_(|b| b.during().equals(Span(1, 5))));
    t.case("path-argument", names().where_(|b| b.during().overlaps(b.during())));
    t.case("aggregate", Booking::select(|b| b.breaks().hull().named("all")));
    t.no_compile("set-method", "a function of one value is not there for several");
    t.case(
        "grouped",
        Booking::select(|b| fields! { name: b.name(), all: b.during().hull(), n: expr::count() })
            .group_by(["name"]),
    );
    t.case("sort", names().order_by(|b| b.during().measure()));
    t.case("minus", names().minus(|b| b.during().overlaps(Span(1, 5))));
    t.case(
        "match",
        Booking::select(|b| {
            Booking::match_(|o| o.during().overlaps(b.during())).select(|o| o.name()).named("others")
        }),
    );
    t.case(
        "with-min",
        Booking::select(|b| fields! { first: b.name().literal().min(), long: b.during().measure() }),
    );
    t.case("value-only", Booking::select(|b| (b.name(), b.during())));
    t.case("count", busy().count());
    t.case("ask", busy().exists());
    t.case(
        "create",
        Booking::create(|b| (b.name().set("Hall"), b.during().set(Span(1, 5)), b.breaks().set([Span(2, 3)]))),
    );
    t.case("update", Booking::update(|b| b.during().set(b.during().widen(1))).for_(entity("b1")));
    t.case("update-where", Booking::update(|b| b.name().set("Hall")).where_(|b| b.during().measure().gt(3)));
    t.case("upsert", Booking::upsert(|b| b.during().set(b.during().widen(1))).for_(entity("b1")));
    let long = || Booking::delete_where(|b| b.during().measure().gt(3));
    t.case("transaction", long().in_transaction("tx-1"));
    t.case("delete", long());
}

pub fn extensions_register(t: &mut Feature) {
    let x = || field("x");
    let of = |name| Extension::define(name);
    t.case("name", Registered(of("Span2").register()));
    t.case("name-dash", Registered(of("time-span").register()));
    t.case("name-of-core", Registered(of("min").register()));
    t.case("member", Registered(of("other").function("a.b", x()).register()));
    t.case("member-twice", Registered(of("other").function("x", x()).aggregate("x", field("y")).register()));
    t.case("relative-iri", Registered(of("other").function("x", Iri::new("x")).register()));
    assert_eq!(SPAN.name(), "span");
    t.case("datatype-taken", Registered(of("other").datatype::<Span>().register()));
}
