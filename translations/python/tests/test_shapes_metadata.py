"""The metadata of the fixture shapes and of the built-in ones is that of `shapes.json`."""

import json
from typing import Any

import pytest

import contract
import linked
from fixtures import field_notes, inventory, people
from linked import Shape
from linked._json import dumps
from linked.registry import package_named

MODULES = (linked, people, field_notes, inventory)
EXPECTED: list[dict[str, Any]] = contract.read("shapes.json")["shapes"]


def declared() -> dict[str, type[Shape]]:
    found = {}
    for module in MODULES:
        for value in vars(module).values():
            if isinstance(value, type) and issubclass(value, Shape):
                found[value.__iri__] = value
    return found


def test_there_is_a_class_for_every_shape() -> None:
    assert declared().keys() == {shape["id"] for shape in EXPECTED}


@pytest.mark.parametrize("expected", EXPECTED, ids=lambda shape: shape["name"])
def test_metadata(expected: dict[str, Any]) -> None:
    shape = declared()[expected["id"]]
    about_the_file = {"ts", "builtIn"}
    expected = {key: value for key, value in expected.items() if key not in about_the_file}
    assert json.loads(dumps(shape.__shape__.to_data())) == expected


@pytest.mark.parametrize(("name", "slug"), contract.read("shapes.json")["slugs"].items())
def test_package_slugs(name: str, slug: str) -> None:
    assert package_named(name).slug == slug


@pytest.mark.parametrize("expected", contract.read("shapes.json")["packages"])
def test_package_iris(expected: dict[str, str]) -> None:
    assert package_named(expected["name"]).iri == expected["iri"]
