"""The metadata of the fixture shapes and of the built-in ones is that of the contract."""

import json
from dataclasses import replace
from typing import Any

import pytest

import contract
import linked
from fixtures import field_notes, path_node, shapes_layer
from fixtures.field_notes import Topic
from linked import Node, PropertyInfo, Shape, ShapeInfo, shape_hash
from linked._json import dumps
from linked.ontologies import shacl
from linked.registry import is_built_in, package_named

OF_QUERIES: list[dict[str, Any]] = contract.read("shapes.json")["shapes"]
OF_SHAPES: list[dict[str, Any]] = contract.read("shapes-layer.json")["shapes"]


def declared() -> list[type[Shape]]:
    built_in = [shape for shape in linked.shapes() if is_built_in(shape)]
    others = (path_node.PathNode, field_notes.Notice, field_notes.Booking)
    return [*built_in, *shapes_layer.ALL.values(), *others]


def key(shape: dict[str, Any]) -> tuple[str, bool]:
    return shape["id"], "builtIn" in shape


# Two shapes have the IRI of `PathNode`: the built-in one and a fixture.
DECLARED = {(shape.__iri__, is_built_in(shape)): shape for shape in declared()}


def test_there_is_a_class_for_every_shape() -> None:
    assert DECLARED.keys() == {key(shape) for shape in (*OF_QUERIES, *OF_SHAPES)}


@pytest.mark.parametrize("expected", [*OF_QUERIES, *OF_SHAPES], ids=lambda shape: shape["name"])
def test_metadata(expected: dict[str, Any]) -> None:
    shape = DECLARED[key(expected)]
    about_the_file = {"ts", "builtIn"}
    expected = {key: value for key, value in expected.items() if key not in about_the_file}
    assert json.loads(dumps(shape.__shape__.to_data())) == expected


@pytest.mark.parametrize(("name", "slug"), contract.read("shapes.json")["slugs"].items())
def test_package_slugs(name: str, slug: str) -> None:
    assert package_named(name).slug == slug


@pytest.mark.parametrize("expected", contract.read("shapes.json")["packages"])
def test_package_iris(expected: dict[str, str]) -> None:
    assert package_named(expected["name"]).iri == expected["iri"]


RAW = "https://ex.org/s/Raw"


def test_an_empty_text_in_a_shape_given_as_data_is_left_out() -> None:
    """Also in the hash; core gives the same one with and without them."""

    def raw(shape: dict[str, Any], prop: dict[str, Any]) -> ShapeInfo:
        info = PropertyInfo(
            id=f"{RAW}.a",
            label="a",
            path=Node("https://ex.org/a"),
            node_kind=shacl.Literal,
            **prop,
        )
        whole = {"description": None, "properties": (info,), **shape}
        return replace(Topic.__shape__, id=RAW, target_class=Node("https://ex.org/Raw"), **whole)

    plain = raw({}, {})
    assert shape_hash(plain) == "93048f991684a08de484e87fb40b76256109ca0a529471a3d80120e9fc4dd1e8"
    for empty in (
        raw({"description": "", "display_name": "", "message": ()}, {}),
        raw({}, {"description": "", "name": "", "flags": "", "message": ()}),
    ):
        assert shape_hash(empty) == shape_hash(plain)
        assert empty.to_data() == plain.to_data()
    for prop in ({"default_value": ""}, {"has_value": ""}):
        assert shape_hash(raw({}, prop)) != shape_hash(plain)
