"""Queries and transactions that a task stops waiting for."""

from __future__ import annotations

import asyncio
import gc
import threading
import warnings
from collections.abc import Iterator
from typing import Any

import pytest

from fixtures.people import Person
from linked import DatasetError, LinkedStorage, TransactionEndedError
from linked.transaction import Transaction
from stores import Stub, routing

write = Person.create(name="Moa")


class Slow(Stub):
    """Waits, in the call that is named, until it may go on."""

    def __init__(self, wait_in: str = "") -> None:
        self.wait_in = wait_in
        self.done: list[str] = []
        self.reached = threading.Event()
        self.go = threading.Event()

    def _do(self, what: str) -> None:
        if what == self.wait_in:
            self.reached.set()
            assert self.go.wait(5)
        self.done.append(what)

    def answer(self, wire: str) -> Any:
        self._do("write")
        return {"id": "ex:moa", "name": "Moa"}

    def begin_transaction(self) -> str:
        return "t"

    def commit(self, transaction: str) -> None:
        self._do("commit")

    def rollback(self, transaction: str) -> None:
        self._do("rollback")


@pytest.fixture
def slow() -> Iterator[Slow]:
    store = Slow()
    with routing(store):
        yield store
        store.go.set()


async def stopped_in(store: Slow, task: asyncio.Task[Any]) -> None:
    """Cancels a task once the store is in the call that waits."""
    await asyncio.to_thread(store.reached.wait, 5)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task


def test_a_cancelled_query_is_no_part_of_a_commit(slow: Slow) -> None:
    slow.wait_in = "write"
    seen: list[Transaction] = []

    async def work() -> None:
        async with LinkedStorage.transaction() as tx:
            seen.append(tx)
            await stopped_in(slow, asyncio.create_task(write.exec_async(tx)))
            slow.go.set()

    with pytest.raises(TransactionEndedError, match="so nothing of it was kept"):
        asyncio.run(work())
    assert slow.done == ["write", "rollback"]
    assert seen[0].state == "rolled_back"


def test_a_query_that_timed_out(slow: Slow) -> None:
    slow.wait_in = "write"

    async def work() -> None:
        tx = LinkedStorage.begin()
        with pytest.raises(TimeoutError):
            await asyncio.wait_for(write.exec_async(tx), 0.02)
        slow.go.set()
        with pytest.raises(TransactionEndedError, match="rolled back after CancelledError"):
            await asyncio.to_thread(tx.commit)
        with pytest.raises(TransactionEndedError):
            await write.exec_async(tx)

    asyncio.run(work())
    assert slow.done == ["write", "rollback"]


@pytest.mark.parametrize("as_task", [True, False])
def test_a_query_that_nobody_waited_for(slow: Slow, as_task: bool) -> None:
    async def work() -> None:
        async with LinkedStorage.transaction() as tx:
            await write.exec_async(tx)
            lost = write.exec_async(tx)
            kept = asyncio.create_task(lost) if as_task else lost
        assert kept is not None

    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)  # Python says it too, when it is cleared
        with pytest.raises(DatasetError, match="1 of its queries did not end before the commit"):
            asyncio.run(work())
        gc.collect()
    # The task may have sent its query, which is undone then.
    assert slow.done[-1] == "rollback"
    assert "commit" not in slow.done


def test_a_cancelled_commit_is_unknown(slow: Slow) -> None:
    slow.wait_in = "commit"
    seen: list[Transaction] = []

    async def block() -> None:
        async with LinkedStorage.transaction() as tx:
            seen.append(tx)
            await write.exec_async(tx)

    async def work() -> None:
        await stopped_in(slow, asyncio.create_task(block()))
        assert seen[0].state == "unknown"
        slow.go.set()

    asyncio.run(work())
    # The store did answer in the end.
    assert slow.done == ["write", "commit"]
    assert seen[0].state == "committed"


def test_a_cancelled_block_sends_its_rollback(slow: Slow) -> None:
    slow.wait_in = "rollback"

    async def block() -> None:
        async with LinkedStorage.transaction() as tx:
            await write.exec_async(tx)
            await asyncio.sleep(5)

    async def work() -> None:
        task = asyncio.create_task(block())
        while not slow.done:
            await asyncio.sleep(0.001)
        await asyncio.sleep(0.01)
        task.cancel()
        # Cancelled again while the rollback is on its way.
        await stopped_in(slow, task)
        slow.go.set()

    asyncio.run(work())
    assert slow.done == ["write", "rollback"]


def test_a_rollback_that_was_stopped_is_told() -> None:
    class Stopped(Slow):
        def rollback(self, transaction: str) -> None:
            raise KeyboardInterrupt

    with routing(Stopped()):
        tx = LinkedStorage.begin()
        write.exec(tx)
        with (
            pytest.warns(UserWarning, match="could not roll back a transaction"),
            pytest.raises(KeyboardInterrupt),
        ):
            tx.rollback()


def test_queries_at_the_same_time(slow: Slow) -> None:
    async def work() -> None:
        async with LinkedStorage.transaction() as tx:
            await asyncio.gather(*(write.exec_async(tx) for _ in range(3)))

    with warnings.catch_warnings():
        warnings.simplefilter("error")
        asyncio.run(work())
    assert slow.done == ["write", "write", "write", "commit"]
