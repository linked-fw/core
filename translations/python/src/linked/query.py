"""What every query can do: become JSON, and run."""

from __future__ import annotations

from collections.abc import Coroutine, Generator
from dataclasses import replace
from typing import TYPE_CHECKING, Any, ClassVar, Generic, Literal, NoReturn, Self, TypeVar

from ._calls import in_thread
from .errors import LinkedError, QueryError, UnknownPropertyError

if TYPE_CHECKING:
    from .dataset import Dataset
    from .transaction import Transaction

#: What a query gives when it runs.
AnswerT_co = TypeVar("AnswerT_co", covariant=True)


class Query(Generic[AnswerT_co]):
    """A query. Queries never change: every method gives a new one."""

    __slots__ = ("_model",)
    #: What a dataset does with it.
    _kind: ClassVar[Literal["read", "create", "update", "delete", "graph"]] = "read"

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

    def exec(self, dataset: Dataset | Transaction | None = None) -> AnswerT_co:
        """Runs the query and gives its result. It runs in the dataset that `LinkedStorage` has
        for its shape, or in the dataset or transaction that is given."""
        from .storage import execute

        result: AnswerT_co = self._read(execute(self, dataset))
        return result

    def __await__(self) -> Generator[Any, None, AnswerT_co]:
        """`await query` is `await query.exec_async()`."""
        return in_thread(self.exec).__await__()

    def exec_async(
        self, dataset: Dataset | Transaction | None = None
    ) -> Coroutine[Any, Any, AnswerT_co]:
        """`exec()` for asyncio: `await query.exec_async(tx)`. It runs in a thread, with the context
        variables of the task. A task that is cancelled stops waiting; what was sent is done, and
        a transaction it is part of fails."""
        from .transaction import Transaction

        return in_thread(
            lambda: self.exec(dataset),
            dataset._awaited() if isinstance(dataset, Transaction) else None,
        )

    def _read(self, answer: Any) -> Any:
        """The result, of what the store answers."""
        raise NotImplementedError

    def __bool__(self) -> NoReturn:
        raise QueryError("a query has no truth value; run it with .exec(), and look at the result")

    if not TYPE_CHECKING:  # a type checker says already that these do not exist

        def __iter__(self) -> NoReturn:
            raise QueryError("a query has no rows; run it with .exec(), and loop over the result")

        def __len__(self) -> NoReturn:
            raise QueryError("a query has no length; run it with .exec() or .count().exec()")

        def __getitem__(self, _: object) -> NoReturn:
            raise QueryError("a query has no rows; run it with .exec(), and look in the result")

        def __getattr__(self, name: str) -> NoReturn:
            raise UnknownPropertyError(
                f"{type(self).__name__} has no {name}; what was read is in the result of .exec()"
            )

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
