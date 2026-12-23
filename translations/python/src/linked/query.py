"""What every query can do: become JSON, and run."""

from __future__ import annotations

from dataclasses import replace
from typing import Any, NoReturn, Protocol, Self, TypeVar

from .errors import QueryError

ResultT_co = TypeVar("ResultT_co", covariant=True)


class Dataset(Protocol[ResultT_co]):
    """Where queries run. Implement `send` for a store: it gets the query as wire JSON."""

    def send(self, envelope: str, /) -> ResultT_co: ...


class Query:
    """A query. Queries never change: every method gives a new one."""

    __slots__ = ("_model",)

    def __init__(self, model: Any) -> None:
        self._model = model

    def _with(self, **changes: Any) -> Self:
        copy = object.__new__(type(self))
        copy._model = replace(self._model, **changes)
        return copy

    def to_json(self) -> str:
        """The query as wire JSON."""
        from ._encode import envelope

        return envelope(self._model)

    def run(self, dataset: Dataset[ResultT_co]) -> ResultT_co:
        """Sends the query. What comes back is up to the dataset."""
        return dataset.send(self.to_json())

    def __bool__(self) -> NoReturn:
        raise QueryError("a query has no truth value; run it, and look at what comes back")

    def __repr__(self) -> str:
        return f"<{type(self).__name__}>"


class Transactional(Query):
    """A query that can be part of a transaction."""

    __slots__ = ()

    def in_transaction(self, transaction: str) -> Self:
        """The same query as part of a transaction of the store, by its id."""
        if not transaction:
            raise QueryError("a transaction id is a non-empty string")
        current = self._model.transaction
        if current not in (None, transaction):
            raise QueryError(f"this query runs in transaction {current!r} already")
        return self._with(transaction=transaction)
