"""The contract's cases of results: from the JSON of a store to Python values, and what of them
does not fit."""

from __future__ import annotations

import re
from datetime import date, datetime
from decimal import Decimal
from typing import Any

import pytest

import contract
import corpus
from linked import AnswerError, Changed, DeleteResult, Node, Shape
from linked._answers import loads
from stores import Stub

corpus.load()
CASES = contract.layer("results")
#: What the contract writes for a Python value that JSON does not have.
_NUMBERS = {
    "xsd:integer": int,
    "xsd:decimal": Decimal,
    "xsd:double": float,
}


class Answering(Stub):
    def __init__(self, text: str) -> None:
        self.text = text

    def answer(self, wire: str) -> Any:
        return loads(self.text)


def expected(value: Any) -> Any:
    if value == {"id": ""}:
        return None  # an update of many nodes: core gives a node without an IRI
    if isinstance(value, list):
        return [expected(item) for item in value]
    if isinstance(value, dict) and "@type" in value:
        kind, text = value["@type"], value["@value"]
        if kind in _NUMBERS:
            return _NUMBERS[kind](text)
        return date.fromisoformat(text) if kind == "xsd:date" else datetime.fromisoformat(text)
    if isinstance(value, dict):
        return {key: expected(item) for key, item in value.items()}
    return value


def as_data(value: Any) -> Any:
    """A result as the contract writes it."""
    if isinstance(value, Shape):
        assert value._read is not None
        return {key: as_data(item) for key, item in value._read.items()}
    if isinstance(value, Node):
        return {"id": value.id}
    if isinstance(value, DeleteResult):
        return {"deleted": as_data(list(value.deleted)), "count": value.count}
    if isinstance(value, Changed):
        return {"added": as_data(list(value.added)), "removed": as_data(list(value.removed))}
    if isinstance(value, list):
        return [as_data(item) for item in value]
    if isinstance(value, dict):
        return {key: as_data(item) for key, item in value.items()}
    return value


@pytest.mark.parametrize("case", [name for name, case in CASES.items() if "value" in case])
def test_value(case: str) -> None:
    store = Answering(CASES[case]["answer"])
    found = as_data(corpus.CASES[CASES[case]["query"]]().exec(store))
    want = expected(CASES[case]["value"])
    assert found == want
    # `1 == 1.0 == Decimal(1) == True`, so equal is not enough.
    assert types_of(found) == types_of(want)


def types_of(value: Any) -> Any:
    if isinstance(value, dict):
        return {key: types_of(item) for key, item in value.items()}
    return [types_of(item) for item in value] if isinstance(value, list) else type(value)


@pytest.mark.parametrize("case", [name for name, case in CASES.items() if "misfit" in case])
def test_misfit(case: str) -> None:
    query = corpus.CASES[CASES[case]["query"]]()
    with pytest.raises(AnswerError, match=rf"\b{re.escape(CASES[case]['misfit'])}\b"):
        query.exec(Answering(CASES[case]["answer"]))
