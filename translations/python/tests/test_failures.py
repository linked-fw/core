"""What must not pass for something else: a lost write, a wrong answer, a query that never ran."""

from __future__ import annotations

import json
import re
import socket
import threading
import time
import warnings
from collections.abc import Iterator
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any

import pytest

from fixtures import entity
from fixtures.people import Metric, Person
from linked import (
    AnswerError,
    DatasetError,
    Expr,
    LinkedStorage,
    Node,
    QueryError,
    RemoteDataset,
    RemoteDatasetUnreachableError,
    Shape,
    ValidationError,
)
from stores import Stub, routing

MOA = str(entity.p1)
names = Person.select(lambda p: p.name)


class Answering(Stub):
    def __init__(self, given: Any = None) -> None:
        self.given = given

    def answer(self, wire: str) -> Any:
        return self.given


# --- requests


def test_a_request_is_sent_once() -> None:
    """The server answers the first request of each connection, reads the next and hangs up."""
    requests: list[bytes] = []

    def read(connection: socket.socket) -> bytes:
        received = b""
        while b"\r\n\r\n" not in received:
            received += connection.recv(65536)
        head, _, body = received.partition(b"\r\n\r\n")
        found = re.search(rb"content-length: (\d+)", head, re.IGNORECASE)
        while found and len(body) < int(found[1]):
            body += connection.recv(65536)
        requests.append(body)
        return body

    def serve() -> None:
        for number in range(2):
            connection, _ = listener.accept()
            with connection:
                read(connection)
                if number == 0:
                    connection.sendall(b"HTTP/1.1 200 OK\r\ncontent-length: 2\r\n\r\n[]")

    with socket.create_server(("127.0.0.1", 0)) as listener:
        thread = threading.Thread(target=serve, daemon=True)
        thread.start()
        store = RemoteDataset(f"http://127.0.0.1:{listener.getsockname()[1]}", timeout=5)
        assert names.exec(store) == []
        with pytest.raises(RemoteDatasetUnreachableError):
            Person.create(name="Moa").exec(store)
        thread.join(5)
        listener.settimeout(0.05)
        with pytest.raises(TimeoutError):  # nothing more comes
            listener.accept()
    assert len(requests) == 2


# --- dates


@pytest.fixture(params=["UTC", "Europe/Amsterdam", "America/Los_Angeles", "Pacific/Kiritimati"])
def zone(request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch) -> Iterator[str]:
    monkeypatch.setenv("TZ", request.param)
    time.tzset()
    yield request.param
    monkeypatch.undo()
    time.tzset()


@pytest.mark.usefixtures("zone")
def test_a_day_stays_that_day() -> None:
    day = date(2024, 1, 2)
    written = '{"@date":"2024-01-02T00:00:00.000Z"}'
    assert written in Metric.create(joined_on=day).to_json()
    assert written in Metric.select().where(lambda x: x.joined_on.equals(day)).to_json()
    assert written in Metric.select().where(lambda x: x.joined_on.one_of([day])).to_json()
    rows = [{"id": MOA, "joinedOn": {"__dt": "2024-01-02T00:00:00.000Z"}}]
    (found,) = Metric.select(lambda x: x.joined_on).exec(Answering(rows))
    assert found.joined_on == day


def test_a_moment_on_another_day_in_utc_is_no_day() -> None:
    late = datetime(2024, 1, 1, 23, tzinfo=timezone(timedelta(hours=-8)))
    with pytest.raises(ValidationError, match=r"another day in UTC.*\.date\(\)"):
        Metric.create(joined_on=late).to_json()
    for condition in (
        lambda x: x.joined_on.lt(late),
        lambda x: x.joined_on == late,
        lambda x: x.joined_on.not_one_of([late]),
    ):
        with pytest.raises(QueryError, match="joinedOn is a day"):
            Metric.select().where(condition)
    # A property with a time has no such problem.
    assert "2024-01-02T07:00" in Person.create(birth_date=late).to_json()


@pytest.mark.parametrize("text", ["+010000-01-01T00:00:00.000Z", "-000001-01-01T00:00:00.000Z"])
def test_a_date_that_python_does_not_have(text: str) -> None:
    rows = [{"id": MOA, "birthDate": {"__dt": text}}]
    with pytest.raises(AnswerError, match="birthDate, not a date from the year 1 to 9999"):
        Person.select(lambda p: p.birth_date).exec(Answering(rows))


# --- a query is not its answer


def test_a_query_that_never_ran() -> None:
    query: Any = names
    for use in (
        lambda: list(query),
        lambda: len(query),
        lambda: query[0],
        lambda: bool(query),
        lambda: query.name,
        lambda: Person.create(name="Moa").id,  # type: ignore[attr-defined]
    ):
        with pytest.raises(QueryError, match=r"\.exec\(\)"):
            use()


# --- answers

per_hobby = Person.select(lambda p: {"hobby": p.hobby, "n": Expr.count()}).group_by("hobby")
scores = Metric.select(lambda x: {"low": x.scores.min(), "high": x.score.max()})


@pytest.mark.parametrize(
    ("query", "answer", "message"),
    [
        (names, {}, "a list of rows"),
        (names, None, "a list of rows"),
        (names.for_(entity.p1), [], "a row or null"),
        (
            names.for_(entity.p1),
            {"id": "ex:other", "name": "Moa"},
            "'ex:other', and <",
        ),
        (names, [{"name": "Moa"}], "for id"),
        (
            Person.select(lambda p: p.friends),
            [{"id": MOA, "friends": {}}],
            "friends, not a list",
        ),
        (per_hobby, [{"hobby": "Go"}], "null for n, not a number of values"),
        (per_hobby, [{"hobby": "Go", "n": 1.5}], "for n"),
        (Person.delete(entity.p1), None, "what it deleted"),
        (Person.delete(entity.p1), "", "what it deleted"),
        (Person.delete(entity.p1), {}, "for count"),
        (Person.delete(entity.p1), {"count": 1, "deleted": [{"id": "ex:other"}]}, "ex:other"),
        (Person.update(name="Moa").for_(entity.p1), None, "with the node"),
        (Person.update(name="Moa").for_(entity.p1), {"id": "ex:other", "name": "Moa"}, "was asked"),
        (Person.create(name="Moa").with_id("ex:a"), {"id": "ex:b", "name": "Moa"}, "was asked"),
        (Person.create(name="Moa"), None, "with the node"),
    ],
)
def test_an_answer_that_hides_a_failure(query: Any, answer: Any, message: str) -> None:
    with pytest.raises(AnswerError, match=message):
        query.exec(Answering(answer))


def test_numbers() -> None:
    (row,) = scores.exec(Answering([{"id": MOA, "low": 0.1, "high": 4}]))
    assert (type(row["low"]), row["low"]) == (Decimal, Decimal("0.1"))
    infinite = json.loads('[{"id": "ex:m", "low": 1e400, "high": 1}]')
    with pytest.raises(AnswerError, match="for low, not a number"):
        scores.exec(Answering(infinite))


# --- transactions


class Ledger(Stub):
    def __init__(self, lost: bool = False) -> None:
        self.done: list[str] = []
        self.lost = lost

    def answer(self, wire: str) -> Any:
        raise OSError("no disk")

    def begin_transaction(self) -> str:
        return "t"

    def commit(self, transaction: str) -> None:
        if self.lost:
            raise RemoteDatasetUnreachableError("no answer", "http://data", 0)

    def rollback(self, transaction: str) -> None:
        self.done.append("rollback")
        raise OSError("gone")


class Plain(Stub):
    supports = ()

    def __init__(self) -> None:
        self.sent = 0

    def answer(self, wire: str) -> Any:
        self.sent += 1
        return {"id": "ex:a", "name": "Moa"}


def test_a_store_without_transactions_is_the_same_every_time() -> None:
    store = Plain()
    with routing(store), warnings.catch_warnings():
        warnings.simplefilter("error")
        for _ in range(2):
            transaction = LinkedStorage.begin()
            with pytest.raises(UserWarning, match="has no transactions"):
                Person.create(name="Moa").exec(transaction)
            assert transaction.state == "rolled_back"
    assert store.sent == 0


def test_every_store_is_rolled_back_when_warnings_are_errors() -> None:
    first, second = Ledger(), Ledger()
    first.answer = lambda wire: {"id": "ex:a", "count": 1}  # type: ignore[method-assign]
    with routing(first):
        LinkedStorage.set_dataset_for_shapes(second, [Person])
        transaction = LinkedStorage.begin()
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            Metric.create(count=1).exec(transaction)
        with warnings.catch_warnings():
            warnings.filterwarnings("error", message=".*could not roll back")
            warnings.filterwarnings("ignore", message=".*not atomic")
            with pytest.raises(OSError, match="no disk") as raised:
                Person.create(name="Moa").exec(transaction)
    assert first.done == second.done == ["rollback"]
    assert len(raised.value.__notes__) == 2


def test_a_commit_without_an_answer_is_unknown() -> None:
    store = Ledger(lost=True)
    store.answer = lambda wire: {"id": "ex:a", "name": "Moa"}  # type: ignore[method-assign]
    with routing(store), warnings.catch_warnings():
        warnings.simplefilter("ignore")
        transaction = LinkedStorage.begin()
        Person.create(name="Moa").exec(transaction)
        with pytest.raises(DatasetError, match="may have been carried out; only a read tells"):
            transaction.commit()
        assert transaction.state == "unknown"
        with pytest.raises(DatasetError, match="it is unknown"):
            transaction.commit()


# --- arguments


def test_arguments_are_as_in_core() -> None:
    with routing():
        LinkedStorage.set_dataset_for_shapes(Plain(), [Person, Metric.__iri__])
        with pytest.raises(DatasetError, match=r"a list of shapes: \[Report\]"):
            LinkedStorage.set_dataset_for_shapes(Plain(), Person)  # type: ignore[arg-type]
    nodes = [Node("ex:a"), Node("ex:b")]
    assert '"ids":["ex:a","ex:b"]' in Shape.delete(nodes).to_json()
