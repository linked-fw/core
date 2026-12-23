use linked_core::{graph::names, prelude::*, Resource};

use super::entity;
use crate::shapes::*;
use crate::suite::Feature;

pub fn count(t: &mut Feature) {
    let semmy = || Person::query().filter(|p| p.name().eq("Semmy"));
    t.case("shape", Person::count());
    t.case("where", semmy().count());
    t.case("to-count", semmy().count());
    t.case(
        "projection-dropped",
        Person::select(|p| (p.name(), p.friends().name()))
            .order_by(|p| p.name())
            .filter(|p| p.name().eq("Semmy"))
            .limit(10)
            .offset(20)
            .count(),
    );
    t.case("one-subject", Person::query().for_node(entity("p1")).count());
    t.case("subjects", Person::query().for_nodes([entity("p1"), entity("p2")]).count());
    t.case("minus", Person::query().minus_shape::<Employee>().minus(|p| p.hobby()).count());
    t.case("context", Person::query().for_node(Person::context("user")).count());
    t.case("nobody", Person::query().for_node(None::<&str>).count());
    t.case("one", Person::query().one().count());
    t.case("graphs", Person::query().from_graph("urn:graph:a").count());
    t.case("graphs-on-count", Person::count().from_graph(["urn:graph:a", names::DEFAULT]));
    t.case(
        "everything",
        Person::query()
            .from_graph("urn:graph:a")
            .minus_shape::<Employee>()
            .filter(|p| p.name().eq("Moa"))
            .for_nodes([entity("p1")])
            .count(),
    );
    t.case("aggregate-where", Metric::query().filter(|m| m.scores().max().gt(10)).count());
    t.no_compile("root-shape", "`Resource` is no shape to query: it can ask for and delete known nodes");
}

pub fn ask(t: &mut Feature) {
    t.case("by-id", Person::exists(entity("p1")));
    t.case("by-string", Person::exists(prefixed("ex:p1")));
    t.case("where", Person::query().filter(|p| p.name().eq("Semmy")).exists());
    t.case(
        "projection-dropped",
        Person::select(|p| p.friends().name())
            .order_by(|p| p.name())
            .for_node(entity("p1"))
            .offset(10)
            .limit(50)
            .exists(),
    );
    t.case("subjects", Person::query().for_nodes([entity("p1"), entity("p2")]).exists());
    t.case("minus", Person::query().minus_shape::<Employee>().minus(|p| p.name().eq("Moa")).exists());
    t.case("graphs", Person::query().from_graph("urn:graph:a").filter(|p| p.name().eq("Moa")).exists());
    t.case("quantifier", Person::query().filter(|p| p.friends().any(|f| f.name().eq("Moa"))).exists());
    t.case("shapeless", Resource::exists(entity("p1")));
    t.case("shapeless-builder", Resource::exists(entity("p1")));
    t.case("shapeless-graphs", Resource::exists(entity("p1")).from_graph(["urn:graph:a", "urn:graph:b"]));
    t.case("no-graphs", Resource::exists(entity("p1")).from_graph(Vec::<String>::new()));
}
