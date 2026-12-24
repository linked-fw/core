"""The cases of the wire contract, written in this library's language.

A module per group of features calls `cases(feature, ...)` with one function per case, and
`refused(feature, ...)` for what must not work. The functions are written by hand; what they must
give comes from the contract, and only `test_corpus.py` reads it.
"""

from __future__ import annotations

import importlib
import pkgutil
from collections.abc import Callable, Mapping
from typing import Any

CASES: dict[str, Callable[[], Any]] = {}
REFUSED: dict[str, Callable[[], Any]] = {}
#: Queries that core refuses only for the order of their parts, with the case for the other order.
TURNED_AROUND: dict[str, tuple[str, Callable[[], Any]]] = {}
#: Refused cases that cannot even be written here, with the reason.
NOT_EXPRESSIBLE: dict[str, str] = {}

#: Queries of the newer contract, which the pinned version does not have yet.
NEWER: dict[str, Callable[[], Any]] = {}

ALL: set[str] = set()


def cases(feature: str, queries: Mapping[str, Callable[[], Any]]) -> None:
    """Queries, each with the JSON the contract has for it."""
    _add(CASES, feature, queries)


def refused(feature: str, queries: Mapping[str, Callable[[], Any]]) -> None:
    """Queries that must raise, when written or when serialized."""
    _add(REFUSED, feature, queries)


def turned_around(feature: str, queries: Mapping[str, tuple[str, Callable[[], Any]]]) -> None:
    """Queries that core refuses and this library writes as another case, by the contract's rule
    for a condition before one on members."""
    _add(
        TURNED_AROUND,
        feature,
        {name: (f"{feature}/{same_as}", query) for name, (same_as, query) in queries.items()},
    )


def not_expressible(feature: str, reasons: Mapping[str, str]) -> None:
    _add(NOT_EXPRESSIBLE, feature, reasons)


def newer(queries: Mapping[str, Callable[[], Any]]) -> None:
    NEWER.update(queries)


def _add(known: dict[str, Any], feature: str, more: Mapping[str, Any]) -> None:
    for name, value in more.items():
        case = f"{feature}/{name}"
        assert case not in ALL, case
        ALL.add(case)
        known[case] = value


def load() -> None:
    """Runs the modules, which adds their cases."""
    for module in pkgutil.iter_modules(__path__, f"{__name__}."):
        importlib.import_module(module.name)
