"""What must not pass for something else: a lost write, a wrong answer, a query that never ran."""

from __future__ import annotations

import asyncio
import json
import re
import socket
import threading
import time
import warnings
from collections.abc import Callable, Iterator
from contextlib import suppress
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, cast

import pytest

from data_server import Request, closed_url, data_server, json_answer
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
    RemoteDatasetError,
    RemoteDatasetUnreachableError,
    Shape,
    ShapeCatalog,
    Transaction,
    TransactionEndedError,
    ValidationError,
)
from linked.storage import execute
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


def always(status: int, text: str = "") -> Any:
    return lambda _: (status, {}, text.encode())


def test_an_answer_that_ends_in_its_headers() -> None:
    with data_server() as server:
        server.answer = lambda _: b"HTTP/1.1 200 OK\r\ncontent-len"
        store = RemoteDataset(server.url)
        for query in (names, names.for_(entity.p1), Person.create(name="Moa")):
            with pytest.raises(RemoteDatasetUnreachableError, match="within the head") as raised:
                query.exec(store)
            assert raised.value.status == 0
            assert raised.value.outcome_unknown is (query._kind != "read")
        # No answer is not "no match".
        for status in (200, 204):
            server.answer = always(status)
            with pytest.raises(RemoteDatasetError, match="with an empty body"):
                names.for_(entity.p1).exec(store)
        server.answer = lambda _: json_answer(200, "null")
        assert names.for_(entity.p1).exec(store) is None


def test_what_is_known_of_a_request_without_an_answer() -> None:
    write = Person.create(name="Moa")
    with data_server() as server:
        server.answer = lambda _: None
        with pytest.raises(RemoteDatasetError, match="it may have been") as cut:
            write.exec(RemoteDataset(server.url))
        server.answer = lambda _: time.sleep(0.2)
        with pytest.raises(RemoteDatasetError, match=r"timed out; it may have been") as late:
            write.exec(RemoteDataset(server.url, timeout=0.05))
    with pytest.raises(RemoteDatasetError) as never:
        write.exec(RemoteDataset(closed_url()))
    assert "may have been" not in str(never.value)
    assert [e.value.outcome_unknown for e in (cut, late, never)] == [True, True, False]


@pytest.mark.parametrize("url", ["http://h/?key=s3cret", "http://h/data#s3cret", "http://h?"])
def test_a_url_with_more_than_an_address(url: str) -> None:
    with pytest.raises(QueryError, match="without a query") as raised:
        RemoteDataset(url)
    assert "s3cret" not in str(raised.value)


@pytest.mark.parametrize("name", ["Host", "content-length", "Transfer-Encoding", "Accept-Encoding"])
def test_headers_that_are_not_for_the_hook(name: str) -> None:
    with data_server("[]") as server:
        with pytest.raises(DatasetError, match=f"headers gave {name}"):
            names.exec(RemoteDataset(server.url, headers=lambda _: {name: "7"}))
        assert not server.requests


def test_a_short_header_does_not_blot_out_the_message() -> None:
    with data_server() as server:
        server.answer = lambda _: json_answer(500, '{"error": "a bad day at the data server"}')
        with pytest.raises(RemoteDatasetError) as raised:
            names.exec(RemoteDataset(server.url, headers=lambda _: {"x-tenant": "a"}))
    assert raised.value.detail == "a bad day at the data server"


def test_an_answer_has_a_largest_size() -> None:
    with data_server("[" + " " * 200_000 + "]") as server:
        assert names.exec(RemoteDataset(server.url)) == []
        with pytest.raises(RemoteDatasetError, match=r"more than 100000 bytes; read less"):
            names.exec(RemoteDataset(server.url, max_answer_size=100_000))
        # Without a length to know it by.
        text = b"HTTP/1.1 200 OK\r\n\r\n[" + b" " * 200_000 + b"]"
        server.answer = lambda _: text
        with pytest.raises(RemoteDatasetError, match="more than 100000 bytes"):
            names.exec(RemoteDataset(server.url, max_answer_size=100_000))


OWN = '{"error": "busy"}'


@pytest.mark.parametrize(
    ("status", "body", "is_unknown"),
    [
        *((status, body, True) for status in (408, 502, 504, 524) for body in ("<html>", OWN)),
        *((status, "<html>", True) for status in (500, 503, 520, 599)),
        *((501, body, False) for body in ("", "<html>", "null")),
        *((503, body, True) for body in ("", "null", "[]", '"busy"', '{"error": 5}', '{"e": ""}')),
        *((status, OWN, False) for status in (500, 501, 503)),
        *((status, "<html>", False) for status in (400, 404, 413, 429)),
    ],
)
def test_a_failure_the_server_did_not_tell_itself(status: int, body: str, is_unknown: bool) -> None:
    """A page of something before the server says nothing of the write."""

    def answer(request: Request) -> Any:
        method = request.line.split()[1].rpartition("/")[2]
        good = {"ping": '{"supports": ["transactions"]}', "beginTransaction": '"t-1"'}
        if method == "createQuery" and is_kept:
            return json_answer(200, '{"id": "ex:moa", "name": "Moa"}')
        return json_answer(200, good[method]) if method in good else json_answer(status, body)

    write = Person.create(name="Moa")
    with data_server(answer) as server, routing():
        store = RemoteDataset(server.url)
        LinkedStorage.set_default_dataset(store)
        is_kept = False
        with pytest.raises(RemoteDatasetError) as raised:
            write.exec(store)
        assert raised.value.outcome_unknown is is_unknown
        assert ("may have been carried out" in str(raised.value)) is is_unknown
        with pytest.raises(RemoteDatasetError) as read:
            names.exec(store)
        assert not read.value.outcome_unknown
        assert "may have been" not in str(read.value)
        is_kept = True
        transaction = LinkedStorage.begin()
        write.exec(transaction)
        with pytest.raises(DatasetError) as commit:
            transaction.commit()
        assert commit.value.outcome_unknown is is_unknown
        assert ("may have been carried out" in str(commit.value)) is is_unknown
        assert transaction.state == ("unknown" if is_unknown else "rolled_back")
        with pytest.raises(DatasetError) as block, LinkedStorage.transaction() as tx:
            write.exec(tx)
        assert block.value.outcome_unknown is is_unknown


def test_a_write_that_is_lost_inside_a_transaction_is_rolled_back() -> None:
    def answer(request: Request) -> Any:
        method = request.line.split()[1].rpartition("/")[2]
        good = {"ping": '{"supports": ["transactions"]}', "beginTransaction": '"t-1"'}
        if method == "rollback":
            return json_answer(200, "null")
        return json_answer(200, good[method]) if method in good else json_answer(504, "<html>")

    with data_server(answer) as server, routing():
        LinkedStorage.set_default_dataset(RemoteDataset(server.url))
        transaction = LinkedStorage.begin()
        with pytest.raises(RemoteDatasetError) as raised:
            Person.create(name="Moa").exec(transaction)
        assert transaction.state == "rolled_back"
        assert not raised.value.outcome_unknown
        assert not transaction.outcome_unknown
        assert "may have been" not in str(raised.value)


class Losing(Stub):
    """Has no transactions, keeps the first writes, and says nothing to the ones after them."""

    supports = ()

    def __init__(self, keeps: int, error: Exception) -> None:
        self.keeps = keeps
        self.error = error

    def answer(self, wire: str) -> Any:
        self.keeps -= 1
        if self.keeps < 0:
            raise self.error
        return {"id": "ex:moa", "name": "Moa"}


@pytest.mark.parametrize("error", [TimeoutError("late"), ConnectionResetError("gone")])
@pytest.mark.parametrize(("keeps", "state"), [(0, "unknown"), (1, "failed")])
def test_a_write_that_may_have_been_kept(keeps: int, state: str, error: Exception) -> None:
    write = Person.create(name="Moa")

    def lose(tx: Transaction) -> None:
        for _ in range(keeps):
            write.exec(tx)
        with pytest.raises(type(error)):
            write.exec(tx)
        assert tx.state == state
        assert tx.outcome_unknown

    def with_its_own_error() -> None:
        with LinkedStorage.transaction() as tx:
            lose(tx)
            raise LookupError("of the program")

    def without() -> None:
        with LinkedStorage.transaction() as tx:
            lose(tx)

    with routing(), warnings.catch_warnings(record=True) as warned:
        warnings.simplefilter("always")
        LinkedStorage.set_default_dataset(Losing(keeps, error))
        with pytest.raises(LookupError) as raised:
            with_its_own_error()
        assert raised.value.outcome_unknown  # type: ignore[attr-defined]
        assert any("gave no clear answer to a write" in str(each.message) for each in warned)
        LinkedStorage.set_default_dataset(Losing(keeps, error))
        with pytest.raises(TransactionEndedError) as ended:
            without()
        assert ended.value.outcome_unknown
        LinkedStorage.set_default_dataset(Losing(keeps, error))
        transaction = LinkedStorage.begin()
        lose(transaction)
        transaction.rollback()  # there is nothing to do any more
        assert transaction.state == state


class Keeping(Stub):
    """Keeps the writes of a transaction, and what became of it."""

    def __init__(self) -> None:
        self.done: list[str] = []

    def answer(self, wire: str) -> Any:
        return {"id": "ex:moa", "name": "Moa"}

    def begin_transaction(self) -> str:
        return "t"

    def commit(self, transaction: str) -> None:
        self.done.append("commit")

    def rollback(self, transaction: str) -> None:
        self.done.append("rollback")


INVALID: dict[str, Callable[[], Any]] = {
    "create": lambda: Person.create(name=cast("Any", 5)),
    "update": lambda: Person.update(name=cast("Any", 5)).for_(entity.p1),
    "computed": lambda: Person.update(lambda p: {"name": 5}).for_(entity.p1),
    "delete": lambda: Person.delete([]),
    "no-node": lambda: Person.update(name="Moa"),
}


@pytest.mark.parametrize("invalid", INVALID.values(), ids=INVALID)
def test_an_invalid_query_ends_its_transaction(invalid: Callable[[], Any]) -> None:
    runs: tuple[Callable[[Transaction], Any], ...] = (
        lambda tx: invalid().exec(tx),
        lambda tx: execute(invalid(), tx),
    )
    for run in runs:
        store = Keeping()
        with routing():
            LinkedStorage.set_default_dataset(store)
            transaction = LinkedStorage.begin()
            Person.create(name="Moa").exec(transaction)
            with pytest.raises((QueryError, ValidationError)) as told:
                run(transaction)
            assert transaction.state == "rolled_back"
            assert transaction.failed_with is told.value
            with pytest.raises(TransactionEndedError) as raised:
                transaction.commit()
            assert raised.value.__cause__ is told.value
            assert not raised.value.outcome_unknown
            assert store.done == ["rollback"]


def test_an_invalid_query_in_a_block() -> None:
    store = Keeping()
    with routing():
        LinkedStorage.set_default_dataset(store)

        def program() -> None:
            with LinkedStorage.transaction() as tx:
                Person.create(name="Moa").exec(tx)
                with suppress(QueryError):
                    Person.delete([]).exec(tx)

        with pytest.raises(TransactionEndedError, match="went on as if"):
            program()
        assert store.done == ["rollback"]


def test_a_mistake_is_told_each_time_and_nothing_is_sent() -> None:
    query = Person.create(name=cast("Any", 5))
    for tell in (query.to_json, query.exec, lambda: query.exec(Plain())):
        with pytest.raises(ValidationError, match=r"Person\.name is text, got 5"):
            tell()


def test_a_secret_that_would_be_cut() -> None:
    with data_server() as server:
        store = RemoteDataset(server.url, "t0ken-secret")
        for key, length in (("error", 1000), ("code", 80)):
            said = "x" * (length - 6) + "t0ken-secret"
            server.answer = always(500, json.dumps({"error": "e", key: said}))
            with pytest.raises(RemoteDatasetError) as raised:
                names.exec(store)
            error = raised.value
            assert "t0k" not in f"{error} {error.code} {error.detail}"


def test_a_message_is_one_line() -> None:
    problem = {"error": "a\r\nERROR b\x1b[2J\u202ec", "code": "x\ny"}
    with data_server() as server:
        server.answer = always(500, json.dumps(problem))
        with pytest.raises(RemoteDatasetError) as raised:
            names.exec(RemoteDataset(server.url))
    assert str(raised.value).endswith("with 500 (x y): a ERROR b [2J c")
    assert (raised.value.code, raised.value.detail) == ("x y", "a ERROR b [2J c")


# --- conditions


def test_a_missing_value_in_a_condition() -> None:
    """Nothing that is `None` by accident may match more than was meant, least of all here."""
    lost: Any = None
    for condition in (
        lambda p: p.name.equals(lost),
        lambda p: p.name == lost,
        lambda p: p.name.contains(lost),
        lambda p: ~p.name.contains(lost),
        lambda p: p.name.starts_with(lost),
        lambda p: p.name.ends_with(lost),
        lambda p: p.name.matches(lost),
        lambda p: p.name.matches("a", lost),
        lambda p: p.name.concat(lost).equals("a"),
        lambda p: p.name.one_of(lost),
        lambda p: p.name.not_one_of([lost]),
        lambda p: p.birth_date.gt(lost),
        lambda p: p.best_friend.equals(lost),
        lambda p: p.friends.not_equals(lost),
        lambda p: p.friends.some(lost),
        lambda p: p.friends.none(lambda f: lost),
        lambda p: p.name.equals("a").or_(lost),
        lambda p: ~p.name.contains(3),
        lambda p: lost,
        lost,
    ):
        with pytest.raises(QueryError):
            Person.delete_where(condition)
        with pytest.raises(QueryError):
            Person.update(name="Moa").where(condition)
    for nodes in (None, [], [None], ""):
        with pytest.raises(QueryError):
            Person.delete(nodes).to_json()  # type: ignore[arg-type]


def test_a_node_that_is_not_there_is_none() -> None:
    row = Person.select(lambda p: {"n": p.friends.size(), "real": p.is_real_person})
    for query in (names.for_(entity.p1), names.one(), row.for_(entity.p1), row.one()):
        assert query.exec(Answering(None)) is None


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


@pytest.mark.parametrize("text", ["2024", "20240102", "2024-W01-2", "1/2/2024", "2024-01-02T00:00"])
def test_a_date_is_read_in_one_form(text: str) -> None:
    rows = [{"id": MOA, "joinedOn": text}]
    with pytest.raises(AnswerError, match="joinedOn, not a date"):
        Metric.select(lambda x: x.joined_on).exec(Answering(rows))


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
            raise RemoteDatasetUnreachableError("lost", "http://data", 0, outcome_unknown=True)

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
        with pytest.raises(DatasetError, match="may have been carried out, and only a read tells"):
            transaction.commit()
        assert transaction.state == "unknown"
        with pytest.raises(DatasetError, match="it is unknown"):
            transaction.commit()


def test_what_a_store_without_transactions_did_stays() -> None:
    def fresh() -> Transaction:
        transaction = LinkedStorage.begin()
        Person.create(name="Moa").exec(transaction)
        return transaction

    store = Plain()
    with routing(store), warnings.catch_warnings(record=True) as warned:
        warnings.simplefilter("always")
        by_hand = fresh()
        by_hand.rollback()
        by_hand.rollback()
        assert by_hand.state == "failed"
        assert "what this one wrote there stays" in str(warned[-1].message)
        LinkedStorage.set_dataset_for_shapes(Ledger(), [Metric])
        scope = LinkedStorage.transaction()
        block = scope.__enter__()
        Person.create(name="Moa").exec(block)
        with suppress(OSError):
            Metric.create(count=1).exec(block)
        with pytest.raises(TransactionEndedError, match="only a part of it was kept"):
            scope.__exit__(None, None, None)
        assert block.state == "failed"


def test_a_query_that_forgets_its_transaction() -> None:
    async def awaited() -> None:
        async with LinkedStorage.transaction():
            with pytest.warns(UserWarning, match="outside the transaction"):
                await names
        await names

    with routing(Answering([])):
        with LinkedStorage.transaction():
            with pytest.warns(UserWarning, match="outside the transaction"):
                names.exec()
            names.exec(Answering([]))
        names.exec()  # and no warning after it
        asyncio.run(awaited())


# --- asyncio


def test_await_with_a_transaction_or_a_dataset() -> None:
    threads = []

    class Threaded(Ledger):
        def answer(self, wire: str) -> Any:
            threads.append(threading.current_thread())
            return {"id": "ex:a", "name": "Moa"}

        def commit(self, transaction: str) -> None:
            self.done.append(f"commit {transaction}")

    store, other = Threaded(), Threaded()

    async def work() -> None:
        async with LinkedStorage.transaction() as tx:
            moa = await Person.create(name="Moa").exec_async(tx)
            assert moa.name == "Moa"
        await asyncio.create_task(Person.create(name="Moa").exec_async(other))

    with routing(store):
        asyncio.run(work())
    assert store.done == ["commit t"]
    assert len(threads) == 2
    assert threading.main_thread() not in threads


# --- warnings


def no_user(_: str) -> dict[str, str]:
    raise KeyError("user")


def test_warnings_point_at_the_program() -> None:
    async def awaited() -> None:
        async with LinkedStorage.transaction() as tx:
            await Person.create(name="Moa").exec_async(tx)

    def blocking() -> None:
        with LinkedStorage.transaction() as tx:
            Person.create(name="Moa").exec(tx)

    def failing_hook() -> None:
        with data_server("[]") as server:
            names.exec(RemoteDataset(server.url, headers=no_user))

    def everywhere() -> None:
        with routing(Stubborn()):
            LinkedStorage.set_dataset_for_shapes(Stubborn(), [Person])
            Shape.exists(entity.p1).exec()

    uses: list[Any] = [lambda: asyncio.run(awaited()), blocking, failing_hook, everywhere]
    for use in uses:
        with routing(Plain()), warnings.catch_warnings(record=True) as warned:
            warnings.simplefilter("always")
            use()
        assert warned
        assert {warning.filename for warning in warned} == {__file__}
        # Python shows these unless it is told not to.
        assert {warning.category for warning in warned} == {UserWarning}


# --- datasets


class Stubborn(Stub):
    """Equal to every other one, and without a hash."""

    __hash__ = None  # type: ignore[assignment]

    def __eq__(self, other: object) -> bool:
        return isinstance(other, Stubborn)

    def answer(self, wire: str) -> Any:
        return False

    def begin_transaction(self) -> str:
        return "t"

    def commit(self, transaction: str) -> None: ...


def test_datasets_are_told_apart_by_identity() -> None:
    first, second = Stubborn(), Stubborn()
    with routing(first):
        LinkedStorage.set_dataset_for_shapes(second, [Person])
        assert [id(one) for one in LinkedStorage.get_datasets()] == [id(first), id(second)]
        with LinkedStorage.transaction() as tx, pytest.raises(AnswerError):
            Person.create(name="Moa").exec(tx)


def test_a_dataset_that_is_none() -> None:
    storage: Any = LinkedStorage
    with routing():
        for wrong in ("http://x", Plain, [Person], None):
            with pytest.raises(DatasetError, match="a dataset is needed here"):
                storage.set_dataset_for_shapes(wrong, [Person])
            if wrong is not None:
                with pytest.raises(DatasetError, match="a dataset is needed here"):
                    storage.set_default_dataset(wrong)
        with pytest.raises(DatasetError, match="a dataset is needed here"):
            storage.set_dataset_for_shapes([Person], Plain())
        assert LinkedStorage.get_datasets() == ()


def test_a_catalog_without_a_shape_that_is_extended() -> None:
    task = {
        "id": "https://example.org/shape/Task",
        "label": "Task",
        "extends": {"id": "https://example.org/shape/Item"},
        "propertyShapes": [],
    }
    with pytest.warns(UserWarning, match=r"Task> without the shape <.*Item> that it extends"):
        ShapeCatalog.from_([task])


@pytest.mark.parametrize("pattern", ["(" * 100 + ")" * 100, "(a+)+$", r"^(?:\w*)*$", "a" * 6000])
def test_a_pattern_that_python_should_not_run(pattern: str) -> None:
    task = {
        "id": "https://example.org/shape/Task",
        "label": "Task",
        "propertyShapes": [
            {"label": "title", "path": {"id": "https://example.org/title"}, "pattern": pattern}
        ],
    }
    shape = ShapeCatalog.from_([task])["https://example.org/shape/Task"]
    with pytest.warns(UserWarning, match="values are not checked against"):
        shape.create(title="a" * 40 + "!")


# --- arguments


def test_arguments_are_as_in_core() -> None:
    with routing():
        LinkedStorage.set_dataset_for_shapes(Plain(), [Person, Metric.__iri__])
        with pytest.raises(DatasetError, match=r"a list of shapes: \[Report\]"):
            LinkedStorage.set_dataset_for_shapes(Plain(), Person)  # type: ignore[arg-type]
    nodes = [Node("ex:a"), Node("ex:b")]
    assert '"ids":["ex:a","ex:b"]' in Shape.delete(nodes).to_json()
