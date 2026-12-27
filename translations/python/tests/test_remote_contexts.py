"""A data server has contexts of its own, so `RemoteDataset` sends the nodes of the caller."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Iterator
from contextlib import suppress
from typing import Any

import pytest

from data_server import DataServer, data_server, json_answer
from fixtures import entity
from fixtures.people import Person
from linked import (
    AnswerError,
    LinkedStorage,
    QueryError,
    RemoteDataset,
    UnresolvedContextError,
    change,
    get_query_context,
    set_query_context,
    use_query_context,
)
from stores import routing

user = get_query_context("user")
names = Person.select(lambda p: p.name)
MOA = str(entity.p3)


@pytest.fixture
def server() -> Iterator[DataServer]:
    with data_server("null") as running:
        yield running


def sent(server: DataServer) -> Any:
    return json.loads(server.requests[-1].body)["args"][0]


@pytest.mark.parametrize(
    ("query", "key", "written"),
    [
        (names.for_(user), "subject", MOA),
        (names.where(lambda p: p.best_friend.equals(user)), "where", {"bestFriend": {"@id": MOA}}),
        (
            names.where(lambda p: p.best_friend.one_of([user, entity.p2])),
            "where",
            {"bestFriend": {"oneOf": [{"@id": MOA}, {"@id": str(entity.p2)}]}},
        ),
        (
            names.where(lambda p: p.friends.some(lambda f: f.equals(user))),
            "where",
            {"friends.some": {"": {"@id": MOA}}},
        ),
        (names.minus(lambda p: p.best_friend.equals(user)), "minusEntries", None),
        (names.where(lambda p: p.best_friend.equals(user)).count(), "where", None),
        (Person.exists(user), "subject", MOA),
        (Person.create(best_friend=user), "data", None),
        (Person.update(name="Moa").for_(user), "targetId", MOA),
        (Person.update(friends=change(add=[user])).for_(entity.p1), "data", None),
        (Person.delete([user, entity.p1]), "ids", [MOA, str(entity.p1)]),
        (
            Person.delete_where(lambda p: p.best_friend.equals(user)),
            "where",
            {"bestFriend": {"@id": MOA}},
        ),
    ],
)
def test_a_context_is_its_node(server: DataServer, query: Any, key: str, written: Any) -> None:
    before = query.to_json()
    assert '{"@ctx":"user"}' in before
    # The answer `null` does not fit most of them; what was sent counts.
    with use_query_context(user=entity.p3), suppress(AnswerError):
        query.exec(RemoteDataset(server.url))
    text = json.dumps(sent(server))
    assert "@ctx" not in text
    assert MOA in text
    if written is not None:
        assert sent(server)[key] == written
    assert query.to_json() == before


def test_the_node_is_that_of_the_moment_and_the_task(server: DataServer) -> None:
    store = RemoteDataset(server.url)
    query = names.for_(user)

    async def one(node: Any) -> None:
        with use_query_context(user=node):
            await query.exec_async(store)

    async def work() -> None:
        await asyncio.gather(one(entity.p1), one(entity.p2))

    asyncio.run(work())
    subjects = {json.loads(request.body)["args"][0]["subject"] for request in server.requests}
    assert subjects == {str(entity.p1), str(entity.p2)}


def test_without_a_node_nothing_is_sent(server: DataServer) -> None:
    store = RemoteDataset(server.url)
    friends = names.where(lambda p: p.best_friend.equals(user))
    assert names.for_(user).exec(store) is None
    assert friends.one().exec(store) is None
    assert friends.exec(store) == []
    assert Person.exists(user).exec(store) is False
    assert names.for_(user).count().exec(store) == 0
    for query in (
        friends.count(),
        friends.exists(),
        Person.create(best_friend=user),
        Person.update(name="Moa").for_(user),
        Person.update(friends=change(remove=[user])).for_(entity.p1),
        Person.delete(user),
        Person.delete_where(lambda p: p.best_friend.equals(user)),
    ):
        with pytest.raises(UnresolvedContextError, match="nothing is set for the context 'user'"):
            query.exec(store)
    assert not server.requests


def test_a_transaction_goes_on_without_a_node() -> None:
    answers = {"ping": '{"supports": ["transactions"]}', "beginTransaction": '"t"'}
    with data_server() as server, routing(RemoteDataset(server.url)):
        server.answer = lambda request: json_answer(
            200, answers.get(request.line.split()[1].rpartition("/")[2], "null")
        )
        with LinkedStorage.transaction() as tx:
            for write in (Person.delete(user), Person.update(name="Moa").for_(user)):
                with pytest.raises(UnresolvedContextError):
                    write.exec(tx)
        assert tx.state == "committed"
        assert server.requests[-1].line.split()[1].endswith("/commit")


def test_a_property_of_a_context_cannot_be_sent(server: DataServer) -> None:
    with use_query_context(user=entity.p3):
        me = get_query_context("user", Person)
        query = names.where(lambda p: p.name.equals(me.name))
        with pytest.raises(QueryError, match="read the value first"):
            query.exec(RemoteDataset(server.url))
    set_query_context("user", None)
    assert not server.requests
