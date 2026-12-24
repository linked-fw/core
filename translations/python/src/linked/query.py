"""What every query can do: become JSON, and run."""

from __future__ import annotations

from dataclasses import replace
from typing import Any, Generic, NoReturn, Protocol, Self, TypeVar

from .errors import LinkedError, QueryError

ResultT_co = TypeVar("ResultT_co", covariant=True)
#: What a query gives when it runs.
AnswerT_co = TypeVar("AnswerT_co", covariant=True)


class Dataset(Protocol[ResultT_co]):
    """Where queries run. Implement `send` for a store: it gets the query as wire JSON."""

    def send(self, envelope: str, /) -> ResultT_co: ...


class Query(Generic[AnswerT_co]):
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
        try:
            text = self.to_json()
        except LinkedError as error:
            text = f"incomplete: {error}"
        return f"<{type(self).__name__} {text}>"


class Transactional(Query[AnswerT_co]):
    """A query that can be part of a transaction."""

    __slots__ = ()

    def in_transaction(self, transaction: str) -> Self:
        """The same query as part of a transaction of the store, by its id. It comes last: the
        result has no other steps."""
        if not transaction:
            raise QueryError("a transaction id is a non-empty string")
        current = self._model.transaction
        if current is None:
            return self._with(transaction=transaction)
        if current != transaction:
            raise QueryError(f"this query runs in transaction {current!r} already")
        return self

    def _with(self, **changes: Any) -> Self:
        self._refuse_in_transaction()
        return super()._with(**changes)

    def _refuse_in_transaction(self) -> None:
        # Core loses the transaction here without a word.
        if self._model.transaction is not None:
            raise QueryError("in_transaction() comes last; put the other steps before it")
