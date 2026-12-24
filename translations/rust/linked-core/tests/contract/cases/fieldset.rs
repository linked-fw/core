use linked_core::{nested, prelude::*, FieldSet};

use crate::shapes::*;
use crate::suite::{Feature, Fields};

const PERSON: &str = "https://linked.cm/shape/core/Person";

fn labels(labels: &[&str]) -> FieldSet {
    FieldSet::labels::<Person>(labels)
}

pub fn fieldset(t: &mut Feature) {
    t.case("labels", Fields(labels(&["name", "friends"])));
    t.case("callback", Fields(Person::fields(|p| (p.name(), p.friends().name())).untyped()));
    t.case("shape-iri", Fields(FieldSet::labels_of(PERSON, ["name"])));
    t.case("dotted", Fields(labels(&["name", "friends.name", "bestFriend.friends.hobby"])));
    t.case("nested-object", Fields(FieldSet::labels::<Person>([nested("friends", ["name", "hobby"])])));
    t.case(
        "nested-fieldset",
        Fields(FieldSet::labels::<Person>([nested("bestFriend", labels(&["name", "hobby"]))])),
    );
    t.case("fieldset-in-list", Fields(FieldSet::labels::<Person>((labels(&["name"]), "hobby"))));
    // Core takes a path object out of another set; here the set itself goes in.
    t.case("path-object", Fields(FieldSet::labels::<Person>((labels(&["bestFriend.name"]), "hobby"))));
    t.case("type", Fields(labels(&["name", "$type", "bestFriend.$type"])));
    t.case(
        "subselect",
        Fields(Person::fields(|p| p.friends().select(|f| f.name()).named("friends")).untyped()),
    );
    t.case("computed", Fields(Person::fields(|p| p.name().strlen().named("len")).untyped()));
    t.case("cast", Fields(Person::fields(|p| p.pets().as_::<Dog>().guard_dog_level()).untyped()));
    t.case("unknown-label", Fields(labels(&["nope"])));
    t.case("unknown-nested", Fields(labels(&["friends.nope"])));
    t.case("through-literal", Fields(labels(&["name.length"])));
    t.case("unknown-shape", Fields(FieldSet::labels_of("https://example.org/shape/Unknown", ["name"])));
}

pub fn fieldset_all(t: &mut Feature) {
    t.case("all", Fields(FieldSet::all::<Person>().untyped()));
    t.case("subclass", Fields(FieldSet::all::<Employee>().untyped()));
    t.case("depth-one", Fields(FieldSet::all_to_depth::<Person>(1)));
    t.case("depth-two", Fields(FieldSet::all_to_depth::<Article>(2)));
    t.case("depth-self", Fields(FieldSet::all_to_depth::<Pet>(3)));
    t.case("depth-zero", Fields(FieldSet::all_to_depth::<Person>(0)));
}

pub fn fieldset_compose(t: &mut Feature) {
    let two = || Person::fields(|p| (p.name(), p.hobby())).untyped();
    let three = || labels(&["name", "hobby", "friends"]);
    t.case("add", Fields(labels(&["name"]).add(["hobby", "name", "friends.name"])));
    t.case("remove", Fields(three().remove(["hobby"])));
    t.case("remove-nested", Fields(labels(&["name", "friends.name", "hobby"]).remove(["name"])));
    t.case("pick", Fields(three().pick(["friends", "name"])));
    t.case("set", Fields(two().set(["friends"])));
    t.case("select", Fields(two().set(["birthDate"])));
    t.case("merge", Fields(FieldSet::merge(&[two(), labels(&["hobby", "friends.name"]), labels(&["name"])])));
    t.case(
        "merge-aggregate",
        Fields(FieldSet::merge(&[labels(&["friends"]), Person::fields(|p| p.friends().size()).untyped()])),
    );
    t.case("in-select", Person::query().select_fields(labels(&["name"]).add(["hobby"])).limit(3));
    t.case("empty", Fields(labels(&["name"]).remove(["name"])));
    t.case("merge-none", Fields(FieldSet::merge::<()>([])));
    t.case(
        "merge-shapes",
        Fields(FieldSet::merge(&[labels(&["name"]), Topic::fields(|topic| topic.name()).untyped()])),
    );
}
