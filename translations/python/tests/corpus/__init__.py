"""The cases of the wire contract, written in this library's language.

A module per group of features calls `cases(feature, ...)` with one function per case, and
`refused(feature, ...)` for what must not work. The functions are written by hand; what they must
give comes from the contract, and only `test_corpus.py` reads it.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from typing import Any

CASES: dict[str, Callable[[], Any]] = {}
REFUSED: dict[str, Callable[[], Any]] = {}
#: Refused cases that cannot even be written here, with the reason.
NOT_EXPRESSIBLE: dict[str, str] = {}


def cases(feature: str, queries: Mapping[str, Callable[[], Any]]) -> None:
    """Queries, each with the JSON the contract has for it."""
    _add(CASES, feature, queries)


def refused(feature: str, queries: Mapping[str, Callable[[], Any]]) -> None:
    """Queries that must raise, when written or when serialized."""
    _add(REFUSED, feature, queries)


def not_expressible(feature: str, reasons: Mapping[str, str]) -> None:
    _add(NOT_EXPRESSIBLE, feature, reasons)


def _add(known: dict[str, Any], feature: str, more: Mapping[str, Any]) -> None:
    for name, value in more.items():
        case = f"{feature}/{name}"
        assert case not in CASES.keys() | REFUSED.keys() | NOT_EXPRESSIBLE.keys(), case
        known[case] = value
