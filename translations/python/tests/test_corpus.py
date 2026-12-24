"""Every case of the contract gives its exact JSON, or is refused as the contract says."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import pytest

import contract
import corpus
from fixtures.path_node import path_node_registered
from linked import FieldSet, LinkedError, set_query_context
from linked.query import Query

corpus.load()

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


def test_every_case_is_written() -> None:
    assert sorted(EXPECTED.keys() - corpus.ALL) == []
    assert sorted(corpus.ALL - EXPECTED.keys()) == []


#: The same cases as the pinned ones when no newer contract is given.
NEXT = contract.layer("dsl")


def test_every_newer_case_is_written() -> None:
    assert sorted(NEXT.keys() - corpus.ALL - corpus.NEWER.keys()) == []


@pytest.mark.parametrize("case", sorted(corpus.NEWER.keys() & NEXT.keys()))
def test_newer_json(case: str) -> None:
    assert corpus.NEWER[case]().to_json() == NEXT[case]["wire"]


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
