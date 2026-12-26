//! Mutations that have no meaning have no method.

#[path = "../contract/shapes.rs"]
mod shapes;

use linked_core::{prelude::*, Delete, DraftGraph, Resource};
use shapes::*;

fn main() {
    let (one, graph) = ("ex:p1", "urn:graph:a");
    // create/into
    let _ = Person::create(|p| p.name().set("Moa")).into_graph(graph);
    // create/into-empty
    let _ = Person::create(|p| p.name().set("Moa")).into_graph("");
    // create.nested/unshaped
    let _ = Article::update(|a| a.main_topic().set(("name", "Birds")));
    // create.nested/nested-list
    let _ = Person::create(|p| p.friends().set([[iri("ex:p2")]]));
    // update/into
    let _ = Person::update(|p| p.hobby().set("Chess")).for_(one).into_graph(graph);
    // update/top-level-id
    let _ = Person::update(|p| p.hobby().set("Chess")).with_id(one);
    // update.set-change/other-key
    let _ = Person::update(|p| p.friends().other(1));
    // update.bulk/one-after-where
    let _ = Person::update(|p| p.hobby().set("Chess")).where_(|p| p.name().equals("Moa")).for_(one);
    // delete/all-after-where
    let _ = Person::delete_where(|p| p.name().equals("Moa")).all();
    // upsert/for-all
    let _ = Person::upsert(|p| p.name().set("Moa")).for_all();
    // upsert/where
    let _ = Person::upsert(|p| p.name().set("Moa")).where_(|p| p.name().equals("Moa"));
    // shape-sync.failures/no-shape
    let _ = linked_core::registry::current().sync_shape(String::shape().id());
    // upsert/top-level-id
    let _ = Person::upsert(|p| p.name().set("Moa")).with_id(one);
    // update.bulk/all-list
    let _ = Person::update(|p| p.hobby().set("Chess")).for_all([one]);
    // update.bulk/all-empty-list
    let _ = Person::update(|p| p.hobby().set("Chess")).for_all(());
    // delete/all-list
    let _ = Person::delete_all([one]);
    // delete/all-builder-list
    let _ = Person::delete_all().all([one]);
    // delete/no-mode
    let _ = Delete::<Person>::new();
    // delete/into
    let _ = Person::delete(one).into_graph(graph);
    // delete.shapeless/all
    let _ = Resource::delete(one).for_all();
    // delete.shapeless/into
    let _ = Resource::delete(one).into_graph(graph);
    // graph-queries/upsert
    let _ = DraftGraph::upsert(|_| ());
    // graph-queries/delete-all
    let _ = DraftGraph::delete_all();
    // graph-queries/delete-where
    let _ = DraftGraph::delete_where(|g| g.is_iri());
    // A second target.
    let _ = Person::update(|p| p.name().set("Mo")).where_(|p| p.name().equals("Moa")).for_(one);
    let _ = Person::update(|p| p.name().set("Mo")).for_all().for_(one);
    // Values of another kind, and a copy of a property that is no expression.
    let _ = Person::update(|p| p.name().set(1));
    let _ = Person::update(|p| p.best_friend().set("Moa"));
    let _ = Person::update(|p| p.nick_names().add("Mo"));
    let _ = Person::update(|p| p.name().set(p.hobby()));
}
