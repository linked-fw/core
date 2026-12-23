"""Shapes as Turtle."""

from __future__ import annotations

from dataclasses import replace
from typing import Any

from fixtures.field_notes import Article, Route, Section, Topic
from fixtures.inventory import Part
from fixtures.shapes_layer import ALL, SHAPES, Clash, Crate, SubTopic, Trail
from linked import (
    Node,
    PropertyInfo,
    ShapeInfo,
    package_to_turtle,
    shapes_to_turtle,
    single_owner_turtle,
)

from . import REGISTERED, cases

FIELD = {"field": "https://example.org/field/"}


def name_of(shape: Any) -> str:
    info = shape if isinstance(shape, ShapeInfo) else shape.__shape__
    return str(info.name)


cases(
    "turtle.shapes",
    {
        name_of(shape): lambda shape=shape: shapes_to_turtle([shape], prefixes=FIELD)
        for shape in SHAPES
        if shape not in (Article.__base__, Route, Clash)
    }
    | {"Entry": lambda: shapes_to_turtle([Article.__base__], prefixes=FIELD)},  # type: ignore[list-item]
)

bare = ShapeInfo(id="urn:s", name="s", package="x", properties=())

cases(
    "turtle.options",
    {
        "no-prefixes": lambda: shapes_to_turtle([Topic]),
        "several": lambda: shapes_to_turtle([Topic, Section, Part]),
        "several-reversed": lambda: shapes_to_turtle([Part, Section, Topic]),
        "repeated": lambda: shapes_to_turtle([Topic, Topic]),
        "blank-nodes": lambda: shapes_to_turtle([Trail, SubTopic]),
        "none": lambda: shapes_to_turtle([]),
        "longest": lambda: shapes_to_turtle(
            [Topic],
            prefixes={
                "e": "https://example.org/",
                "field": "https://example.org/field/",
                "topic": "https://example.org/field/Top",
            },
        ),
        "same-namespace": lambda: shapes_to_turtle(
            [Topic],
            prefixes={"z": "https://example.org/field/", "f": "https://example.org/field/"},
        ),
        "fixed-again": lambda: shapes_to_turtle([], prefixes={"sh": "http://www.w3.org/ns/shacl#"}),
        "own-namespace": lambda: shapes_to_turtle(
            [Section], own_namespace="https://linked.cm/shape/field-notes/"
        ),
        "fixed-prefix": lambda: shapes_to_turtle([], prefixes={"sh": "https://example.org/"}),
        "prefix-name": lambda: shapes_to_turtle([], prefixes={"1st": "https://example.org/"}),
        "prefix-namespace": lambda: shapes_to_turtle([], prefixes={"e": "example"}),
        "own-namespace-relative": lambda: shapes_to_turtle([], own_namespace="/shape/"),
        "no-id": lambda: shapes_to_turtle([replace(bare, id="")]),
        "negated-path": lambda: shapes_to_turtle([Route]),
        "invalid-metadata": lambda: shapes_to_turtle(
            [
                replace(
                    bare,
                    properties=(
                        PropertyInfo(id="urn:s.a", label="a", path=Node("urn:p"), display_rank=2.5),
                    ),
                )
            ]
        ),
        "unsafe-iri": lambda: shapes_to_turtle([replace(bare, id="https://example.org/a b")]),
    },
)

REGISTERED["turtle.packages/package"] = [
    name for name, shape in ALL.items() if shape not in (Route, Clash)
]

cases(
    "turtle.packages",
    {
        "core": lambda: package_to_turtle("@_linked/core"),
        "package": lambda: package_to_turtle("@example/Field_Notes", prefixes=FIELD),
        "base-uri": lambda: package_to_turtle("acme.inventory"),
        "unknown": lambda: package_to_turtle("nothing"),
        "negated-path": lambda: package_to_turtle("@example/Field_Notes"),
    },
)

cases(
    "turtle.single-owner",
    {
        "one": lambda: single_owner_turtle([Section], prefixes=FIELD),
        "lists": lambda: single_owner_turtle([Article], prefixes=FIELD),
        "several": lambda: single_owner_turtle([Article, Topic, Section]),
        "nothing-owned": lambda: single_owner_turtle([Topic]),
        "no-target-class": lambda: single_owner_turtle([Crate]),
        "complex-path": lambda: single_owner_turtle([Trail]),
    },
)
