"""The metadata of the fixture shapes and of the built-in ones is that of the contract."""

import json
from typing import Any

import pytest

import contract
import linked
from fixtures import field_notes, path_node, shapes_layer
from linked import Shape
from linked._json import dumps
from linked.registry import is_built_in, package_named

OF_QUERIES: list[dict[str, Any]] = contract.read("shapes.json")["shapes"]
OF_SHAPES: list[dict[str, Any]] = contract.read("shapes-layer.json")["shapes"]


def declared() -> list[type[Shape]]:
    built_in = [shape for shape in linked.shapes() if is_built_in(shape)]
    others = (path_node.PathNode, field_notes.Notice)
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
