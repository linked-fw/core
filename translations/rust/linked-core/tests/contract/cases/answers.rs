use linked_core::{ontologies::graphs, prelude::*, Resource};

use super::{entity, user};
use crate::shapes::*;
use crate::suite::Feature;

pub fn count(t: &mut Feature) {
    let semmy = || Person::query().where_(|p| p.name().equals("Semmy"));
    t.case("shape", Person::count());
    t.case("where", semmy().count());
    t.case("to-count", semmy().count());
    t.case(
        "projection-dropped",
        Person::select(|p| (p.name(), p.friends().name()))
            .order_by(|p| p.name())
            .where_(|p| p.name().equals("Semmy"))
            .limit(10)
            .offset(20)
            .count(),
    );
    t.case("one-subject", Person::query().for_(entity("p1")).count());
    t.case("subjects", Person::query().for_all([entity("p1"), entity("p2")]).count());
    t.case("minus", Person::query().minus_shape::<Employee>().minus(|p| p.hobby()).count());
    t.case("context", Person::query().for_(user()).count());
    t.case("nobody", Person::query().for_(None::<&str>).count());
    t.case("nobody-list", Person::query().for_all(()).count());
    t.case("nobody-where", Person::query().where_(|p| p.name().equals("Semmy")).for_(None::<&str>).count());
    t.case("one", Person::query().one().count());
    t.case("graphs", Person::query().from("urn:graph:a").count());
    t.case("graphs-on-count", Person::count().from([iri("urn:graph:a"), graphs::default]));
    t.case(
        "everything",
        Person::query()
            .from("urn:graph:a")
            .minus_shape::<Employee>()
            .where_(|p| p.name().equals("Moa"))
            .for_all([entity("p1")])
            .count(),
    );
    t.case("aggregate-where", Metric::query().where_(|m| m.scores().max().gt(10)).count());
    t.no_compile("root-shape", "`Resource` is no shape to query: it can ask for and delete known nodes");
    t.case("context-where", Person::query().where_(|p| p.best_friend().equals(user())).count());
}

pub fn ask(t: &mut Feature) {
    t.case("by-id", Person::exists(entity("p1")));
    t.case("by-string", Person::exists("ex:p1"));
    t.case("where", Person::query().where_(|p| p.name().equals("Semmy")).exists());
    t.case(
        "projection-dropped",
        Person::select(|p| p.friends().name())
            .order_by(|p| p.name())
            .for_(entity("p1"))
            .offset(10)
            .limit(50)
            .exists(),
    );
    t.case("subjects", Person::query().for_all([entity("p1"), entity("p2")]).exists());
    t.case("minus", Person::query().minus_shape::<Employee>().minus(|p| p.name().equals("Moa")).exists());
    t.case("graphs", Person::query().from("urn:graph:a").where_(|p| p.name().equals("Moa")).exists());
    t.case("quantifier", Person::query().where_(|p| p.friends().some(|f| f.name().equals("Moa"))).exists());
    t.case("nobody", Person::query().for_(None::<&str>).exists());
    t.case("nobody-list", Person::query().for_all(()).exists());
    t.case("nobody-shapeless", Resource::exists(None::<&str>));
    t.case("shapeless", Resource::exists(entity("p1")));
    t.case("shapeless-builder", Resource::exists(entity("p1")));
    t.case("shapeless-graphs", Resource::exists(entity("p1")).from(["urn:graph:a", "urn:graph:b"]));
    t.case("no-graphs", Resource::exists(entity("p1")).from(Vec::<String>::new()));
    t.case("context-where", Person::query().where_(|p| p.best_friend().equals(user())).exists());
}
