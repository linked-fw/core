"""Every case of the contract gives its exact JSON, or is refused as the contract says."""

from __future__ import annotations

import importlib
import pkgutil
from collections.abc import Iterator
from typing import Any

import pytest

import contract
import corpus
from fixtures.path_node import path_node_registered
from linked import FieldSet, LinkedError, set_query_context
from linked.query import Query

for module in pkgutil.iter_modules(corpus.__path__, "corpus."):
    importlib.import_module(module.name)

EXPECTED: dict[str, dict[str, Any]] = {
    case["id"]: case
    for feature in contract.read("features.json")["features"]
    if feature["layer"] == "dsl"
    for case in contract.cases("dsl", feature["id"])
}


@pytest.fixture(autouse=True)
def as_every_case_starts() -> Iterator[None]:
    set_query_context("user", None)
    with path_node_registered():
        yield


def written_cases() -> set[str]:
    return corpus.ALL


def test_every_case_is_written() -> None:
    written = written_cases()
    assert sorted(EXPECTED.keys() - written) == []
    assert sorted(written - EXPECTED.keys()) == []


@pytest.mark.parametrize("case", corpus.CASES)
def test_json(case: str) -> None:
    query = corpus.CASES[case]()
    assert isinstance(query, (Query, FieldSet))
    assert query.to_json() == EXPECTED[case]["wire"]


@pytest.mark.parametrize("case", corpus.REFUSED)
def test_refused(case: str) -> None:
    assert "error" in EXPECTED[case]
    with pytest.raises(LinkedError):
        corpus.REFUSED[case]().to_json()


@pytest.mark.parametrize("case", corpus.TURNED_AROUND)
def test_turned_around(case: str) -> None:
    same_as, query = corpus.TURNED_AROUND[case]
    assert "error" in EXPECTED[case]
    assert query().to_json() == EXPECTED[same_as]["wire"]


@pytest.mark.parametrize("case", corpus.NOT_EXPRESSIBLE)
def test_only_refusals_are_not_expressible(case: str) -> None:
    assert "error" in EXPECTED[case]
