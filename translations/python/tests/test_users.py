"""The headers of a request are those of the user whose code runs the query, however it runs."""

from __future__ import annotations

import asyncio
import json
import threading
import time
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from contextvars import ContextVar
from typing import Any

import pytest

from data_server import DataServer, Request, data_server, json_answer
from fixtures import entity
from fixtures.people import Person
from linked import LinkedStorage, RemoteDataset
from stores import routing

signed_in: ContextVar[str | None] = ContextVar("signed_in", default=None)
USERS = ("semmy", "moa", "jinx", "quinn")


@pytest.fixture
def server() -> Iterator[DataServer]:
    with data_server() as running:
        running.answer = answer
        yield running


def answer(request: Request) -> Any:
    match request.line.split()[1].rpartition("/")[2]:
        case "ping":
            return json_answer(200, '{"supports": ["transactions"]}')
        case "beginTransaction":
            return json_answer(200, json.dumps(request.headers["x-linked-user-token"]))
        case "updateQuery":
            written = json.loads(request.body)["args"][0]
            return json_answer(200, json.dumps({"id": written["targetId"], **written["data"]}))
    time.sleep(0.01)  # so that the requests of the users are there at the same time
    return json_answer(200, "null" if b'"args":["' in request.body else "[]")


def hook(_: str) -> dict[str, str] | None:
    user = signed_in.get()
    return user and {"x-linked-user-token": user, "dpop": "proof"}  # type: ignore[return-value]


def query_of(user: str) -> Any:
    return Person.select(lambda p: p.name).where(lambda p: p.name.equals(user))


def check(server: DataServer, *, count: int) -> None:
    """Each query names the user it is of, and so does its transaction."""
    requests = [one for one in server.requests if b"args" in one.body and b"[]" not in one.body]
    assert len(requests) == count
    for request in requests:
        assert request.headers["x-linked-user-token"].encode() in request.body


async def awaited(query: Any) -> None:
    await query


async def in_a_transaction(query: Any) -> None:
    async with LinkedStorage.transaction() as tx:
        await query.exec_async(tx)
        await Person.update(hobby=signed_in.get()).for_(entity.p1).exec_async(tx)


@pytest.mark.parametrize(
    ("run", "requests"),
    [
        (lambda query: query.exec_async(), 1),
        (awaited, 1),
        (lambda query: asyncio.to_thread(query.exec), 1),
        (in_a_transaction, 3),
    ],
)
def test_users_in_tasks(server: DataServer, run: Callable[[Any], Any], requests: int) -> None:
    async def request_of(user: str) -> None:
        signed_in.set(user)
        await run(query_of(user))

    async def work() -> None:
        await asyncio.gather(*map(request_of, USERS * 5))

    with routing(RemoteDataset(server.url, headers=hook)):
        asyncio.run(work())
    check(server, count=len(USERS) * 5 * requests)


def test_users_in_threads(server: DataServer) -> None:
    def request_of(user: str) -> None:
        with signed_in_as(user), LinkedStorage.transaction() as tx:
            query_of(user).exec()
            query_of(user).exec(tx)

    with (
        routing(RemoteDataset(server.url, headers=hook)),
        pytest.warns(UserWarning, match="runs outside the transaction"),
        ThreadPoolExecutor(3) as pool,
    ):
        list(pool.map(request_of, USERS * 5))
    check(server, count=len(USERS) * 5 * 3)


class signed_in_as:  # noqa: N801
    def __init__(self, user: str) -> None:
        self.user = user

    def __enter__(self) -> None:
        self.token = signed_in.set(self.user)

    def __exit__(self, *_: object) -> None:
        signed_in.reset(self.token)


def test_a_query_that_another_task_awaits(server: DataServer) -> None:
    async def work() -> None:
        started = []
        for user in USERS:
            with signed_in_as(user):
                started.append(query_of(user).exec_async())
        with signed_in_as("another"):
            await asyncio.gather(*started)

    with routing(RemoteDataset(server.url, headers=hook)):
        asyncio.run(work())
    check(server, count=len(USERS))


def test_what_another_request_left_in_a_thread_is_not_read(server: DataServer) -> None:
    left = threading.local()

    def from_thread(_: str) -> dict[str, str]:
        return {"x-linked-user-token": left.user, "dpop": "proof"}

    async def work() -> None:
        def handler() -> None:
            left.user = "somebody else"

        await asyncio.gather(*(asyncio.to_thread(handler) for _ in range(50)))
        await asyncio.gather(*(query_of(user).exec_async() for user in USERS))

    with (
        routing(RemoteDataset(server.url, headers=from_thread)),
        pytest.warns(UserWarning, match="headers of .* failed with AttributeError"),
    ):
        asyncio.run(work())
    assert len(server.requests) == len(USERS)
    assert not any("x-linked-user-token" in request.headers for request in server.requests)
