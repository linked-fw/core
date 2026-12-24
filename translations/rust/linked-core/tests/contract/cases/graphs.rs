use linked_core::graph::{names, Content, Patch};
use linked_core::{prelude::*, ComponentsGraph, DraftGraph, NamedGraph, OntologyGraph, ShapesGraph, Triples};

use super::entity;
use crate::shapes::*;
use crate::suite::Feature;

pub fn triples(t: &mut Feature) {
    let p1 = || Triples::of_subject(entity("p1"));
    let draft = || DraftGraph::read_content("urn:graph:draft");
    t.case("node", p1());
    t.case("to-node", Triples::to_object(entity("p1")));
    t.case("predicate", Triples::of_predicate(field("tag")).from_graph("urn:graph:a"));
    t.case("node-predicate", p1().with_predicate(field("tag")));
    t.case("to-node-predicate", Triples::to_object(entity("p1")).with_predicate(field("tag")));
    t.case("graphs", p1().from_graph(["urn:graph:b", "urn:graph:a", "urn:graph:b"]));
    t.case("everything", p1().limit(10).from_graph("urn:graph:a").with_predicate(field("tag")));
    t.case("graph", draft());
    t.case("graph-limit", NamedGraph::read_content("urn:graph:draft").limit(1001));
    t.case("exec", p1());
    t.case("exists", p1().limit(10).exists());
    t.case("relative", Triples::of_subject(iri("p1")));
    t.case("limit-zero", p1().limit(0));
    t.no_compile("limit-fraction", "a limit is a whole number, `u64`");
    t.case("predicate-alone", Triples::of_predicate(field("tag")));
    t.case("graph-from", draft().from_graph("urn:graph:a"));
    t.case("empty-graphs", p1().from_graph(Vec::<String>::new()));
}

pub fn triples_terms(t: &mut Feature) {
    let a = || Triples::to_any_of([field("A")]).from_graph("urn:graph:a");
    t.case("objects", Triples::to_any_of([field("A"), field("B")]).from_graph("urn:graph:a"));
    t.case(
        "objects-predicate",
        Triples::to_any_of([field("A"), field("B")]).with_predicate(field("topic")).from_graph("urn:graph:a"),
    );
    t.case("objects-alone", Triples::to_any_of([field("A"), field("B")]));
    t.case("objects-predicate-alone", Triples::to_any_of([field("A")]).with_predicate(field("topic")));
    let none = || Vec::<linked_core::Iri>::new();
    t.case("objects-none", Triples::to_any_of(none()).from_graph("urn:graph:a"));
    t.case("predicates-none", Triples::of_any_predicate(none()).from_graph("urn:graph:a"));
    t.case(
        "predicates-to-node",
        Triples::to_object(entity("p1")).with_any_predicate([field("a"), field("b")]),
    );
    t.case("predicates-alone", Triples::of_any_predicate([field("a")]));
    t.case("predicates", Triples::of_any_predicate([field("a"), field("b")]).from_graph("urn:graph:a"));
    t.case("predicates-node", Triples::of_subject(entity("p1")).with_any_predicate([field("a"), field("b")]));
    // A list of terms has no page, so there is no limit to drop.
    t.case("limit-dropped", a());
    t.case("repeats", Triples::to_any_of([field("A"), field("A")]).from_graph("urn:graph:a"));
    t.case("which-exist", a());
    t.case("exists", a());
    t.no_compile("two-lists", "a read that lists objects takes one predicate");
    t.no_compile("exec", "a read of terms has a type of its own, and one way to send it");
    t.no_compile("one-term", "a read of terms is made from a list");
}

pub fn graph_queries(t: &mut Feature) {
    let one = || Content::turtle("<urn:a> <urn:b> 1 .");
    t.case(
        "create",
        OntologyGraph::create("urn:graph:o")
            .set(|g| (g.package().set("@example/x"), g.version().set("1.0.0"))),
    );
    t.case("create-bare", NamedGraph::create("urn:graph:a"));
    t.case(
        "create-all-fields",
        OntologyGraph::create("urn:graph:o").set(|g| {
            (
                g.package().set("@example/x"),
                g.sources().set(["https://example.org/a.ttl"]),
                g.attributed_to().set(entity("p1")),
                g.feeds_hierarchy().set(true),
                g.package_hashes().set(["h1", "h2"]),
            )
        }),
    );
    t.case(
        "create-content",
        DraftGraph::create("urn:graph:d").with_content(Content::turtle("<urn:a> <urn:b> \"c\" .")),
    );
    t.case(
        "create-content-hash",
        ShapesGraph::create("urn:graph:s")
            .set(|g| g.package().set("@example/x"))
            .with_content(Content::n_triples("<urn:a> <urn:b> \"c\" .\n"))
            .with_content_hash("abc"),
    );
    let next = || OntologyGraph::update("urn:graph:o").set(|g| g.version().set("1.1.0"));
    t.case("update", next());
    t.case("update-replace", next().replace_content(Content::turtle("")));
    t.case(
        "update-patch",
        next()
            .patch_content(Patch::insert(one()).and_delete(Content::turtle("<urn:a> <urn:b> 2 .")))
            .with_content_hash("h"),
    );
    t.case("update-unset", ComponentsGraph::update("urn:graph:c").set(|g| g.attributed_to().unset()));
    t.case("replace", DraftGraph::replace_content("urn:graph:d", one()));
    t.case("replace-hash", DraftGraph::replace_content("urn:graph:d", one()).with_content_hash("h"));
    t.case("patch", DraftGraph::patch_content("urn:graph:d", Patch::insert(one())));
    t.case("drop", DraftGraph::delete("urn:graph:d"));
    t.case(
        "own-name",
        OntologyGraph::create(OntologyGraph::iri_for(FIELD_NOTES))
            .set(|g| g.package().set("@example/Field_Notes")),
    );
    t.case("shapes-name", ShapesGraph::delete(ShapesGraph::iri_for(ACME)));
    t.case("records", NamedGraph::select(|g| (g.name(), g.content_hash(), g.modified())));
    t.case("exec", DraftGraph::delete("urn:graph:d"));
    t.case("relative", DraftGraph::delete("d"));
    t.case("portable", DraftGraph::delete(names::DEFAULT));
    t.case("registry", NamedGraph::update(names::REGISTRY).set(|_| ()));
    let two = || Content::turtle("<urn:a> <urn:b> 2 .");
    let patch = |patch| DraftGraph::patch_content("urn:graph:d", patch);
    t.case("patch-both", patch(Patch::insert(one()).and_delete(two())));
    t.case("patch-delete-first", patch(Patch::delete(two()).and_insert(one())));
    t.case("patch-delete-first-sent", patch(Patch::delete(two()).and_insert(one())));
    t.case("patch-delete", patch(Patch::delete(two())));
    let text_first = || Content::turtle("<urn:a> <urn:b> 1 .").text_first();
    t.case("replace-text-first", DraftGraph::replace_content("urn:graph:d", text_first()));
    t.case("replace-text-first-sent", DraftGraph::replace_content("urn:graph:d", text_first()));
    t.case("patch-text-first", patch(Patch::insert(text_first())));
    let each = "a graph is created, changed and deleted by name; its shape has no other mutations";
    t.no_compile("upsert", each);
    t.no_compile("delete-all", each);
    t.no_compile("delete-where", each);
}
