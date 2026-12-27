use linked_core::{Orphans, Registry, Resource, Shape, ShapeSync};

use crate::layer::Feature;
use crate::layer_shapes::*;
use crate::shapes::*;

fn one<S: Shape>(registry: &Registry) -> ShapeSync {
    registry.sync_shape(S::shape().id())
}

fn forced<S: Shape>(registry: &Registry) -> ShapeSync {
    one::<S>(registry).force()
}

pub fn shape_sync_one(t: &mut Feature) {
    t.sync("new", one::<Topic>);
    t.sync("by-iri", |registry| registry.sync_shape("https://linked.cm/shape/field-notes/Topic"));
    t.sync("unchanged", one::<Topic>);
    t.sync("changed", one::<Topic>);
    t.sync("no-hash", one::<Topic>);
    t.sync("no-answer", one::<Topic>);
    t.sync("other-rows", one::<Topic>);
    t.sync("force", forced::<Topic>);
}

pub fn shape_sync_data(t: &mut Feature) {
    t.sync("Topic", forced::<Topic>);
    t.sync("Section", forced::<Section>);
    t.sync("Entry", forced::<Entry>);
    t.sync("Article", forced::<Article>);
    t.sync("PressRelease", forced::<PressReleaseShape>);
    t.sync("Part", forced::<Part>);
    t.sync("SubTopic", forced::<SubTopic>);
    t.sync("IndexCard", forced::<IndexCard>);
    t.sync("Trail", forced::<Trail>);
    t.sync("Specimen", forced::<Specimen>);
    t.sync("Crate", forced::<Crate>);
}

pub fn shape_sync_all(t: &mut Feature) {
    t.sync("empty-store", Registry::sync_shapes);
    t.sync("unchanged", Registry::sync_shapes);
    t.sync("one-changed", Registry::sync_shapes);
    t.sync("order", Registry::sync_shapes);
    t.sync("core-package", Registry::sync_shapes);
    t.sync("orphan-left", Registry::sync_shapes);
    t.sync("force", |registry| registry.sync_shapes().force());
}

pub fn shape_sync_orphans(t: &mut Feature) {
    let all = |registry: &Registry| registry.sync_shapes().orphans(Orphans::All);
    t.sync("all", all);
    t.sync("owned", |registry| registry.sync_shapes().orphans(Orphans::OwnedNamespaces));
    t.sync("owned-built-in-only", |registry| registry.sync_shapes().orphans(Orphans::OwnedNamespaces));
    t.sync("none", |registry| registry.sync_shapes().orphans(Orphans::Keep));
    t.sync("after-writes", all);
    t.sync("force", |registry| all(registry).force());
}

pub fn shape_sync_failures(t: &mut Feature) {
    t.refused("unknown-iri", |registry| registry.sync_shape("https://linked.cm/shape/field-notes/Nothing"));
    t.no_compile("no-shape", "only a type that is a shape has an IRI to give");
    t.refused("core-package", one::<Person>);
    t.refused("built-in", one::<Resource>);
    t.refused("generated-iri", one::<Section>);
    t.refused("generated-iri-all", Registry::sync_shapes);
    t.sync("negated-path", one::<Route>);
    t.sync("negated-path-all", Registry::sync_shapes);
    t.sync("negated-path-force", |registry| registry.sync_shapes().force());
    t.sync("read-fails", one::<Topic>);
    t.sync("read-fails-all", Registry::sync_shapes);
    t.sync("delete-fails", one::<Topic>);
    t.sync("create-fails", one::<Topic>);
    t.sync("one-task-fails", Registry::sync_shapes);
}
