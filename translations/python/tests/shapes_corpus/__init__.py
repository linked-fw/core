"""The cases about shapes themselves: the registry, Turtle, hashes and syncing.

As in `corpus`, the calls are written by hand and `test_shapes_corpus.py` compares what they give
with the contract.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping
from typing import Any

#: What each case calls. A case of a sync gets something to sync with, see `test_shapes_corpus.py`.
CASES: dict[str, Callable[..., Any]] = {}


def cases(feature: str, calls: Mapping[str, Callable[..., Any]]) -> None:
    for name, call in calls.items():
        case = f"{feature}/{name}"
        assert case not in CASES, case
        CASES[case] = call
