"""Several queries that a store does together, or not at all."""

from __future__ import annotations

import threading
import warnings
from collections.abc import Callable
from types import TracebackType
from typing import TYPE_CHECKING, Any, Literal, TypeAlias
from weakref import WeakSet

from .dataset import Dataset, name_of, send
from .errors import DatasetError, TransactionEndedError
from .remote import RemoteDatasetUnreachableError

if TYPE_CHECKING:
    from .query import Query

#: `"failed"`: committed in some stores only. `"unknown"`: a store did not answer the commit, and
#: may have carried it out.
TransactionState: TypeAlias = Literal["open", "committed", "rolled_back", "failed", "unknown"]

_warned: WeakSet[Dataset] = WeakSet()


class Transaction:
    """Queries that take effect together: `with LinkedStorage.transaction() as tx:`.

    Run a query in it with `query.exec(tx)`. A store hears of the transaction with the first query
    that goes there. When a query fails the transaction is rolled back and over. Each store has a
    transaction of its own; several together are not atomic.
    """

    def __init__(self, dataset_for: Callable[[Query[Any]], Dataset]) -> None:
        self._dataset_for = dataset_for
        self._state: TransactionState = "open"
        self._failure: BaseException | None = None
        #: The id of the transaction in each store it has reached; `None` where there are none.
        self._stores: dict[Dataset, str | None] = {}
        # Its queries run one after the other, whichever threads they come from.
        self._lock = threading.RLock()

    @property
    def state(self) -> TransactionState:
        return self._state

    @property
    def failed_with(self) -> BaseException | None:
        """What ended it, when a query or the commit failed."""
        return self._failure

    def commit(self) -> None:
        """Makes the changes permanent, in one store after the other."""
        with self._lock:
            self._check_open("commit")
            opened = self._opened()
            done: list[str] = []
            for position, (dataset, transaction) in enumerate(opened):
                try:
                    dataset.commit(transaction)
                except BaseException as error:
                    lost = isinstance(error, RemoteDatasetUnreachableError)
                    self._failure = error
                    self._state = "unknown" if lost else "failed" if done else "rolled_back"
                    self._roll_back(opened[position:], error)
                    if lost:
                        others = f" (committed: {', '.join(done)})" if done else ""
                        raise DatasetError(
                            f"{name_of(dataset)} did not answer the commit, so its queries may "
                            f"have been carried out; only a read tells{others}: {error}"
                        ) from error
                    if not done or not isinstance(error, Exception):
                        raise
                    raise DatasetError(
                        f"the transaction was committed in {', '.join(done)} and failed in "
                        f"{name_of(dataset)}: {error}"
                    ) from error
                done.append(name_of(dataset))
            self._state = "committed"

    def rollback(self) -> None:
        """Undoes everything. Once is enough; again does nothing."""
        with self._lock:
            if self._state == "rolled_back":
                return
            self._check_open("roll back")
            self._state = "rolled_back"
            self._roll_back(self._opened())

    def _send(self, query: Query[Any]) -> Any:
        from .query import Transactional

        if not isinstance(query, Transactional):
            raise DatasetError(
                "reads of triples and queries of whole graphs do not run in a transaction; run "
                "them with .exec() or .exec(dataset)"
            )
        if query._model.transaction is not None:
            raise DatasetError("this query is part of another transaction already")
        with self._lock:
            self._check_open("run a query in")
            try:
                dataset = self._dataset_for(query)
                transaction = self._reach(dataset)
                return send(
                    query if transaction is None else query.in_transaction(transaction), dataset
                )
            except BaseException as error:
                self._failure = error
                self._state = "rolled_back"
                self._roll_back(self._opened(), error)
                raise

    def _reach(self, dataset: Dataset) -> str | None:
        if dataset in self._stores:
            return self._stores[dataset]
        others = ", ".join(map(name_of, self._stores))
        transaction = None
        dataset.init()
        if "transactions" in dataset.supports:
            transaction = dataset.begin_transaction()
            if not isinstance(transaction, str) or not transaction:
                raise DatasetError(f"{name_of(dataset)} began a transaction but gave no id for it")
        elif dataset not in _warned:
            warnings.warn(
                f"{name_of(dataset)} has no transactions: the queries of this one run there one "
                "by one, and cannot be undone",
                stacklevel=5,
            )
            # After it, so that a warning that is an error is one every time.
            _warned.add(dataset)
        self._stores[dataset] = transaction
        if others:
            warnings.warn(
                f"this transaction reaches {name_of(dataset)} as well as {others}; each has a "
                "transaction of its own, and together they are not atomic",
                stacklevel=5,
            )
        return transaction

    def _opened(self) -> list[tuple[Dataset, str]]:
        return [(dataset, id) for dataset, id in self._stores.items() if id is not None]

    def _roll_back(
        self, stores: list[tuple[Dataset, str]], cause: BaseException | None = None
    ) -> None:
        problems = []
        for dataset, transaction in stores:
            try:
                dataset.rollback(transaction)
            except Exception as error:  # the store ends this one itself
                problems.append(
                    f"{name_of(dataset)} could not roll back a transaction, which will expire "
                    f"there: {error}"
                )
        for problem in problems:
            try:
                warnings.warn(problem, stacklevel=3)
            except Warning:
                if cause is None:
                    raise
                cause.add_note(problem)  # what failed first is what the caller must see

    def _check_open(self, what: str) -> None:
        if self._state != "open":
            reason = f" after {self._failure}" if self._failure is not None else ""
            raise TransactionEndedError(
                f"cannot {what} this transaction: it is {self._state.replace('_', ' ')}{reason}"
            ) from self._failure


class TransactionScope:
    """A `with` block that is one transaction: it commits at the end, and rolls back when the
    block raises. `async with` works too."""

    def __init__(self, begin: Callable[[], Transaction]) -> None:
        self._begin = begin
        self._transaction: Transaction | None = None

    def __enter__(self) -> Transaction:
        if self._transaction is not None:
            raise DatasetError("this transaction has begun already; ask for a new one")
        self._transaction = self._begin()
        return self._transaction

    def __exit__(
        self, _: type[BaseException] | None, error: BaseException | None, __: TracebackType | None
    ) -> None:
        transaction = self._transaction
        assert transaction is not None
        if error is not None:
            if transaction.state == "open":
                transaction.rollback()
        elif transaction.state == "open":
            transaction.commit()
        elif transaction.failed_with is not None:
            raise TransactionEndedError(
                "a query of this transaction failed, so nothing of it was kept, and the block "
                "went on as if it was"
            ) from transaction.failed_with

    async def __aenter__(self) -> Transaction:
        return self.__enter__()

    async def __aexit__(
        self,
        kind: type[BaseException] | None,
        error: BaseException | None,
        at: TracebackType | None,
    ) -> None:
        import asyncio

        await asyncio.to_thread(self.__exit__, kind, error, at)
