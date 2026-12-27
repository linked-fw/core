"""Listing shapes, and what the registry knows of them."""

from fixtures.field_notes import Article, Entry, PressReleaseShape, Section, Topic, field
from fixtures.people import Dog, Employee, Person, Pet
from fixtures.shapes_layer import Crate, SubTopic
from linked import (
    Node,
    Shape,
    find_shape,
    metamodel,
    packages,
    shape_by_iri,
    shapes,
    shapes_for_class,
    shapes_of,
    sub_shapes,
    super_shapes,
)

from . import cases

FIELD_NOTES = "https://linked.cm/shape/field-notes"
PART = Node("https://acme.example.org/shape/acme-inventory/Part")

cases(
    "registry.lookup",
    {
        "all": lambda: [shape.__shape__ for shape in shapes()],
        "all-classes": lambda: shapes(),
        "by-iri": lambda: shape_by_iri(f"{FIELD_NOTES}/Topic"),
        "class-by-iri": lambda: find_shape(f"{FIELD_NOTES}/PressRelease"),
        "by-reference": lambda: shape_by_iri(PART),
        "unknown": lambda: find_shape(f"{FIELD_NOTES}/Nothing"),
    },
)

cases(
    "registry.inheritance",
    {
        "super": lambda: super_shapes(PressReleaseShape),
        "super-one": lambda: super_shapes(Topic),
        "super-root": lambda: super_shapes(Shape),
        "sub": lambda: sub_shapes(Entry),
        "sub-direct": lambda: [sub_shapes(Person), sub_shapes(Pet)],
        "sub-none": lambda: sub_shapes(Dog),
        "sub-root": lambda: sub_shapes(Shape),
        "is-sub": lambda: [
            Entry in super_shapes(PressReleaseShape),
            Article in super_shapes(PressReleaseShape),
            Shape in super_shapes(Topic),
        ],
        "is-not-sub": lambda: [
            Entry in super_shapes(Entry),
            Article in super_shapes(Entry),
            SubTopic in super_shapes(Topic),
        ],
    },
)

cases(
    "registry.target-class",
    {
        "own": lambda: Article.__shape__.target_class,
        "inherited": lambda: SubTopic.__shape__.target_class,
        "none": lambda: [Crate.__shape__.target_class, Shape.__shape__.target_class],
        "one": lambda: shapes_for_class(field.Article),
        "several": lambda: shapes_for_class(field.Trail),
        "sub-shape-left-out": lambda: shapes_for_class(field.Topic),
        "sub-shape-class": lambda: shapes_for_class(field.PressRelease),
        "unknown": lambda: shapes_for_class(field.Nothing),
    },
)

cases(
    "registry.properties",
    {
        "own": lambda: PressReleaseShape.__shape__.properties,
        "all": lambda: [
            prop for shape in PressReleaseShape.__shape__.lineage() for prop in shape.properties
        ],
        "unique": lambda: PressReleaseShape.__shape__.all_properties,
        "unique-employee": lambda: Employee.__shape__.all_properties,
        "root": lambda: Shape.__shape__.properties,
        "by-label": lambda: [
            Article.__shape__.find(label) for label in ("title", "code", "label", "nothing")
        ],
        "by-label-own": lambda: [
            Article.__shape__.find(label, inherited=False) for label in ("title", "code")
        ],
        "metamodel": lambda: [
            metamodel.NodeShape.__shape__.properties,
            metamodel.PropertyShape.__shape__.properties,
        ],
    },
)

cases(
    "registry.packages",
    {
        "names": lambda: packages(),
        "shapes": lambda: shapes_of("@example/Field_Notes"),
        "base-uri": lambda: shapes_of("acme.inventory"),
        "core": lambda: shapes_of("@_linked/core"),
        "unknown": lambda: shapes_of("nothing"),
        "sub-shape": lambda: Section in shapes_of("@example/Field_Notes"),
    },
)
