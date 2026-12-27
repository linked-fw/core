"""Several queries that a store does together, or not at all."""

from __future__ import annotations

import asyncio
import threading
from collections.abc import Callable, Iterator
from contextlib import AbstractContextManager, contextmanager, suppress
from contextvars import ContextVar
from itertools import count
from types import TracebackType
from typing import TYPE_CHECKING, Any, Literal, TypeAlias
from weakref import ReferenceType, ref

from ._calls import finished, warn
from ._identity import ByIdentity
from .dataset import Dataset, name_of, send
from .errors import AnswerError, DatasetError, TransactionEndedError, UnresolvedContextError

if TYPE_CHECKING:
    from .query import Query

#: `"rolled_back"`: nothing of it was kept. `"failed"`: only a part was, that of the stores that had
#: committed or have no transactions. `"unknown"`: the commit, or a write in a store without
#: transactions, got no clear answer, and may have been carried out.
TransactionState: TypeAlias = Literal["open", "committed", "rolled_back", "failed", "unknown"]

#: The datasets without transactions that a warning told of, by `id()`.
_warned: dict[int, ReferenceType[Dataset]] = {}


class Transaction:
    """Queries that take effect together: `with LinkedStorage.transaction() as tx:`.

    Run a query in it with `query.exec(tx)`. A store hears of the transaction with the first query
    that goes there. When a query fails or is not valid the transaction is rolled back and over,
    also when the program catches the error. Each store has a transaction of its own; several
    together are not atomic.
    """

    def __init__(self, dataset_for: Callable[[Query[Any]], Dataset]) -> None:
        self._dataset_for = dataset_for
        self._state: TransactionState = "open"
        self._failure: BaseException | None = None
        self._undone = False
        #: The id of the transaction in each store it has reached; `None` where there are none.
        self._stores: ByIdentity[Dataset, str | None] = ByIdentity()
        #: Datasets without transactions that have written: that stays.
        self._kept: ByIdentity[Dataset, None] = ByIdentity()
        #: Datasets without transactions that gave no clear answer to a write, and may have kept it.
        self._unclear: ByIdentity[Dataset, None] = ByIdentity()
        self._commit_is_unknown = False
        #: The queries that were begun with `exec_async()` and did not end, by number.
        self._awaiting: set[int] = set()
        self._numbers = count()
        #: Why it cannot commit any more, when a query was cancelled.
        self._cancelled: BaseException | None = None
        # Its queries run one after the other, whichever threads they come from.
        self._lock = threading.RLock()

    @property
    def state(self) -> TransactionState:
        return self._state

    @property
    def failed_with(self) -> BaseException | None:
        """What ended it, when a query or the commit failed."""
        return self._failure

    @property
    def outcome_unknown(self) -> bool:
        """Whether a store may have kept something of it without saying so. Only a read tells."""
        return self._commit_is_unknown or bool(self._unclear)

    def commit(self) -> None:
        """Makes the changes permanent, in one store after the other."""
        with self._lock:
            self._check_open("commit")
            self._refuse_unfinished()
            self._check_open("commit")
            opened = self._opened()
            # What is known while it is on its way, also to a task that no longer waits for it.
            self._state, self._commit_is_unknown = "unknown", True
            done: list[str] = []
            for position, (dataset, transaction) in enumerate(opened):
                try:
                    dataset.commit(transaction)
                except BaseException as error:
                    self._not_committed(opened[position:], done, error)
                    raise
                done.append(name_of(dataset))
            self._state, self._commit_is_unknown = "committed", False

    def _awaited(self) -> AbstractContextManager[None]:
        """Goes around a query that a task waits for. Without that query there is no commit."""
        number = next(self._numbers)
        self._awaiting.add(number)

        @contextmanager
        def waiting() -> Iterator[None]:
            try:
                yield
            except (asyncio.CancelledError, GeneratorExit) as error:
                # The thread that sends it goes on, and has the lock: whoever is next rolls back.
                self._cancelled = error
                raise
            finally:
                self._awaiting.discard(number)

        return waiting()

    def _refuse_unfinished(self) -> None:
        if self._awaiting and self._cancelled is None:
            self._cancelled = DatasetError(
                f"{len(self._awaiting)} of its queries did not end before the commit: a coroutine "
                "or task that was not awaited"
            )

    def _stop(self, error: BaseException) -> None:
        self._roll_back(error)
        self._failure = error

    def _not_committed(
        self, left: list[tuple[Dataset, str]], done: list[str], error: BaseException
    ) -> None:
        """Ends it after a commit that failed. Raises an error that says more, when there is."""
        name = name_of(left[0][0])
        is_unknown = self._commit_is_unknown = _may_be_done(error)
        self._failure = error
        self._state = "failed" if done or self._kept else "unknown" if is_unknown else "rolled_back"
        self._undone = not done
        problems = self._undo(left[1:] if is_unknown else left)
        if is_unknown:
            # It may still be open there. If not, the store refuses this, which says nothing new.
            with suppress(Exception):
                left[0][0].rollback(left[0][1])
        _tell(problems, error)
        if not isinstance(error, Exception) or not (done or is_unknown):
            return
        committed = f"the transaction was committed in {', '.join(done)}; " if done else ""
        what = (
            f"{name} gave no answer of its own to the commit, so its queries may have been "
            "carried out, and only a read tells"
            if is_unknown
            else f"the commit failed in {name}"
        )
        failure = DatasetError(f"{committed}{what}: {error}")
        failure.outcome_unknown = is_unknown
        raise failure from error

    def rollback(self) -> None:
        """Undoes everything. Once is enough; again does nothing."""
        self._roll_back(None)

    def _roll_back(self, cause: BaseException | None) -> None:
        with self._lock:
            if self._undone:
                return
            if self._state != "open":
                self._check_open("roll back")
            self._state = "failed" if self._kept else "unknown" if self._unclear else "rolled_back"
            self._undone = True
            _tell(self._undo(self._opened()), cause)

    def _check(self, query: Query[Any]) -> None:
        """A query that is not valid ends it too, though no store hears of that query."""
        from .query import Transactional

        try:
            query.to_json()
        except UnresolvedContextError:
            raise
        except BaseException as error:
            with self._lock:
                if self._state == "open" and isinstance(query, Transactional):
                    self._stop(error)
            raise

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
            dataset = None
            sent = False
            try:
                dataset = self._dataset_for(query)
                transaction = self._reach(dataset)
                sent = transaction is None and query._kind != "read"
                answer = send(
                    query if transaction is None else query.in_transaction(transaction), dataset
                )
                if sent:
                    self._kept[dataset] = None
                return answer
            except UnresolvedContextError:
                raise  # nothing was sent, so it goes on, as in core
            except BaseException as error:
                if _may_be_done(error):
                    # In a store with transactions all of it is rolled back, and a read keeps
                    # nothing: then nothing is unknown, whatever the store says of its answer.
                    if sent and dataset is not None:
                        self._unclear[dataset] = None
                    _state_outcome(error, is_unknown=sent)
                self._stop(error)
                raise
            finally:
                if self._cancelled is not None and self._state == "open":
                    self._stop(self._cancelled)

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
        elif (known := _warned.get(id(dataset))) is None or known() is not dataset:
            warn(
                f"{name_of(dataset)} has no transactions: the queries of this one run there one "
                "by one, and cannot be undone"
            )
            # After it, so that a warning that is an error is one every time.
            _warned[id(dataset)] = ref(dataset)
        self._stores[dataset] = transaction
        if others:
            warn(
                f"this transaction reaches {name_of(dataset)} as well as {others}; each has a "
                "transaction of its own, and together they are not atomic"
            )
        return transaction

    def _opened(self) -> list[tuple[Dataset, str]]:
        return [(dataset, id) for dataset, id in self._stores.items() if id is not None]

    def _undo(self, stores: list[tuple[Dataset, str]]) -> list[str]:
        """Rolls back in these stores, all of them, and says what is not undone."""
        problems = [
            f"{name_of(dataset)} has no transactions, so what this one wrote there stays"
            for dataset in self._kept
        ] + [
            f"{name_of(dataset)} has no transactions and gave no clear answer to a write, which "
            "may have been carried out"
            for dataset in self._unclear
        ]
        interrupted = None
        for dataset, transaction in stores:
            try:
                dataset.rollback(transaction)
            except BaseException as error:  # the store ends this one itself
                if not isinstance(error, Exception):
                    interrupted = error
                problems.append(
                    f"{name_of(dataset)} could not roll back a transaction, which will expire "
                    f"there: {str(error) or type(error).__name__}"
                )
        if interrupted is not None:
            _tell(problems, interrupted)
            raise interrupted
        return problems

    def _check_open(self, what: str) -> None:
        if self._cancelled is not None and self._state == "open":
            self._stop(self._cancelled)
        if self._state != "open":
            reason = (
                f" after {str(self._failure) or type(self._failure).__name__}"
                if self._failure is not None
                else ""
            )
            raise TransactionEndedError(
                f"cannot {what} this transaction: it is {self._state.replace('_', ' ')}{reason}"
            ) from self._failure


def _may_be_done(error: BaseException) -> bool:
    """Whether a store may have done what it was asked, although this went wrong."""
    stated: bool | None = getattr(error, "__dict__", {}).get("outcome_unknown")
    if stated is not None:
        return stated
    return (
        not isinstance(error, Exception)
        or isinstance(error, (AnswerError, TimeoutError, ConnectionError))
        or bool(getattr(error, "outcome_unknown", False))
    )


def _state_outcome(error: BaseException, *, is_unknown: bool) -> None:
    with suppress(AttributeError):  # an error of a store that takes no attributes stays as it is
        error.outcome_unknown = is_unknown  # type: ignore[attr-defined]


def _tell(problems: list[str], cause: BaseException | None) -> None:
    for problem in problems:
        try:
            warn(problem)
        except Warning:
            if cause is None:
                raise
            cause.add_note(problem)  # what failed first is what the caller must see


#: The transaction of the `with` block that runs, in this thread or task.
_current: ContextVar[Transaction | None] = ContextVar("linked_transaction", default=None)


def warn_outside() -> None:
    """For a query that is told nothing of the transaction it is written in."""
    current = _current.get()
    if current is not None and current.state == "open":
        warn(
            "this query runs outside the transaction of the block it is in; give it the "
            "transaction, .exec(tx), or a dataset when that is meant"
        )


def warn_inside() -> None:
    """For a transaction that is begun in the block of another."""
    current = _current.get()
    if current is not None and current.state == "open":
        warn(
            "this transaction begins inside the block of another, and has nothing to do with it: "
            "what it commits stays when the other one is rolled back; to do all of it together, "
            "use the transaction of the block"
        )


class TransactionScope:
    """A `with` block that is one transaction: it commits at the end, and rolls back when the
    block raises. `async with` works too."""

    def __init__(self, begin: Callable[[], Transaction]) -> None:
        self._begin = begin
        self._transaction: Transaction | None = None
        self._outer: Transaction | None = None

    def __enter__(self) -> Transaction:
        if self._transaction is not None:
            raise DatasetError("this transaction has begun already; ask for a new one")
        self._transaction = self._begin()
        self._outer = _current.get()
        _current.set(self._transaction)
        return self._transaction

    def __exit__(
        self, _: type[BaseException] | None, error: BaseException | None, __: TracebackType | None
    ) -> None:
        _current.set(self._outer)
        self._end(error)

    def _end(self, error: BaseException | None) -> None:
        transaction = self._transaction
        assert transaction is not None
        if error is not None:
            if transaction.state == "open":
                transaction._roll_back(error)
            if transaction.outcome_unknown:
                _state_outcome(error, is_unknown=True)
        elif transaction.state == "open" and transaction._cancelled is None:
            transaction.commit()
        elif transaction.state == "open":
            transaction._stop(transaction._cancelled or DatasetError("a query was cancelled"))
            self._end(None)
        elif transaction.failed_with is not None:
            kept = {"failed": "only a part", "unknown": "perhaps a part"}.get(
                transaction.state, "nothing"
            )
            failure = transaction.failed_with
            ended = TransactionEndedError(
                f"a query of this transaction failed ({str(failure) or type(failure).__name__}), "
                f"so {kept} of it was kept, and the block "
                "went on as if all was"
            )
            ended.outcome_unknown = transaction.outcome_unknown
            raise ended from failure

    async def __aenter__(self) -> Transaction:
        return self.__enter__()

    async def __aexit__(
        self, _: type[BaseException] | None, error: BaseException | None, __: TracebackType | None
    ) -> None:
        _current.set(self._outer)
        if error is None and self._transaction is not None:
            # Here, as a task that nobody awaited may end while a thread is on its way.
            self._transaction._refuse_unfinished()
        # It is sent, also when the task is cancelled now: nobody else would end the transaction.
        await finished(lambda: self._end(error))
