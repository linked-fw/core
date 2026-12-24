use linked_core::shapes::{NodeShape, PropertyShape};
use linked_core::{PropertyMeta, Resource, Shape, ShapeMeta};

use crate::layer::Feature;
use crate::layer_shapes::*;
use crate::shapes::*;

pub fn registry_lookup(t: &mut Feature) {
    let registry = registry();
    t.result("all", registry.shapes());
    // A shape and its metadata are one thing here.
    t.result("all-classes", registry.shapes());
    t.result("by-iri", registry.shape(&FIELD_NOTES.shape_iri("Topic")));
    t.result("class-by-iri", registry.shape("https://linked.cm/shape/field-notes/PressRelease"));
    t.result("by-reference", registry.shape("https://acme.example.org/shape/acme-inventory/Part"));
    t.result("unknown", registry.shape("https://linked.cm/shape/field-notes/Nothing"));
}

pub fn registry_inheritance(t: &mut Feature) {
    let supers = |shape: &'static ShapeMeta| shape.super_shapes().collect::<Vec<_>>();
    let registry = registry();
    t.result("super", supers(PressReleaseShape::shape()));
    t.result("super-one", supers(Topic::shape()));
    t.result("super-root", supers(Resource::shape()));
    t.result("sub", registry.sub_shapes(Entry::shape()));
    t.result("sub-direct", [registry.sub_shapes(Person::shape()), registry.sub_shapes(Pet::shape())]);
    t.result("sub-none", registry.sub_shapes(Dog::shape()));
    t.result("sub-root", registry.sub_shapes(Resource::shape()));
    let press_release = PressReleaseShape::shape();
    t.result(
        "is-sub",
        [
            press_release.is_sub_shape_of(Entry::shape()),
            press_release.is_sub_shape_of(Article::shape()),
            Topic::shape().is_sub_shape_of(Resource::shape()),
        ],
    );
    t.result(
        "is-not-sub",
        [
            Entry::shape().is_sub_shape_of(Entry::shape()),
            Entry::shape().is_sub_shape_of(Article::shape()),
            Topic::shape().is_sub_shape_of(SubTopic::shape()),
        ],
    );
}

pub fn registry_target_class(t: &mut Feature) {
    let registry = registry();
    t.result("own", Article::shape().target_class());
    t.result("inherited", SubTopic::shape().target_class());
    t.result("none", [Crate::shape().target_class(), Resource::shape().target_class()]);
    t.result("one", registry.shapes_for_class(field("Article").as_str()));
    t.result("several", registry.shapes_for_class(field("Trail").as_str()));
    t.result("sub-shape-left-out", registry.shapes_for_class(field("Topic").as_str()));
    t.result("sub-shape-class", registry.shapes_for_class(field("PressRelease").as_str()));
    t.result("unknown", registry.shapes_for_class(field("Nothing").as_str()));
}

pub fn registry_properties(t: &mut Feature) {
    fn all(shape: &'static ShapeMeta) -> Vec<&'static PropertyMeta> {
        let inherited = shape.super_shapes().flat_map(ShapeMeta::properties);
        shape.properties().iter().chain(inherited).collect()
    }

    let (press_release, article) = (PressReleaseShape::shape(), Article::shape());
    t.result("own", press_release.properties().iter().collect::<Vec<_>>());
    t.result("all", all(press_release));
    t.result("unique", press_release.all_properties());
    t.result("unique-employee", Employee::shape().all_properties());
    t.result("root", Resource::shape().properties().iter().collect::<Vec<_>>());
    t.result("by-label", ["title", "code", "label", "nothing"].map(|label| article.property(label)));
    let own = |label: &str| article.properties().iter().find(|property| property.label() == label);
    t.result("by-label-own", ["title", "code"].map(own));
    t.result(
        "metamodel",
        [NodeShape::shape(), PropertyShape::shape()]
            .map(|shape| shape.properties().iter().collect::<Vec<_>>()),
    );
}

pub fn registry_packages(t: &mut Feature) {
    let registry = registry();
    t.result("names", registry.packages());
    t.result("shapes", registry.package_shapes(FIELD_NOTES.name()));
    t.result("base-uri", registry.package_shapes(ACME.name()));
    t.result("core", registry.package_shapes("@_linked/core"));
    t.result("unknown", registry.package_shapes("nothing"));
    let of_package = registry.package_shapes(FIELD_NOTES.name());
    t.result("sub-shape", of_package.iter().any(|shape| shape.id() == Section::shape().id()));
}
