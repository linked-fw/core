//! A list is read and written as a whole.

#[path = "../contract/shapes.rs"]
mod shapes;

use linked_core::prelude::*;
use shapes::*;

fn main() {
    // select.list-refusals/equals
    let _ = Article::query().where_(|a| a.keywords().equals("x"));
    // select.list-refusals/one-of
    let _ = Article::query().where_(|a| a.keywords().one_of(["x"]));
    // select.list-refusals/count-distinct
    let _ = Article::select(|a| a.contributors().count_distinct());
    // select.list-refusals/select
    let _ = Article::select(|a| a.contributors().select(|c| c.label()));
    // select.list-refusals/where
    let _ = Article::select(|a| a.contributors().where_(|c| c.is_iri()));
    // select.list-refusals/as
    let _ = Article::select(|a| a.contributors().as_::<Person>());
    // One value is no list.
    let _ = Article::update(|a| a.keywords().set("a"));
}
