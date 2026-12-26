"""Datasets for tests."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any, get_args

from linked import Dataset, Feature, LinkedStorage
from linked.query import Query


class Stub(Dataset):
    """Supports everything, and answers with what `answer()` gives for the wire JSON."""

    supports = get_args(Feature)

    def answer(self, wire: str) -> Any:
        raise AssertionError("nothing may be sent")

    def _answer(self, query: Query[Any]) -> Any:
        return self.answer(query.to_json())

    read_query = create_query = update_query = delete_query = graph_query = _answer


@contextmanager
def routing(default: Dataset | None = None) -> Iterator[None]:
    """`LinkedStorage` with only this dataset, and as it was afterwards."""
    before = LinkedStorage._default, LinkedStorage._pinned
    LinkedStorage._default, LinkedStorage._pinned = default, {}
    try:
        yield
    finally:
        LinkedStorage._default, LinkedStorage._pinned = before
