"""What the store does over HTTP, beside the cases of the contract."""

from __future__ import annotations

import asyncio
import json
import pickle
import threading
import time
import traceback
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any

import pytest

from data_server import DataServer, closed_url, data_server, json_answer
from fixtures import entity
from fixtures.field_notes import Topic
from fixtures.people import Metric, Person
from linked import (
    AnswerError,
    DatasetError,
    Expr,
    LinkedStorage,
    QueryError,
    RemoteDataset,
    RemoteDatasetError,
    RemoteDatasetUnauthorizedError,
    RemoteDatasetUnreachableError,
    TransactionEndedError,
    get_query_context,
    sync_shape,
    use_query_context,
)
from stores import routing

TOKEN = "s3cret-t0ken"
names = Person.select(lambda p: [p.name])


@pytest.fixture(autouse=True)
def nothing_is_set() -> Iterator[None]:
    with routing():
        yield


@pytest.fixture
def server() -> Iterator[DataServer]:
    with data_server() as server:
        yield server


def test_a_request(server: DataServer) -> None:
    server.answer = lambda _: json_answer(200, '[{"id":"ex:moa","name":"Moa"}]')
    (moa,) = names.exec(RemoteDataset(f" {server.url}/ ", f" {TOKEN}\n"))
    assert (moa.id, moa.name) == ("ex:moa", "Moa")
    (request,) = server.requests
    assert request.line == "POST /call/@_linked/server/readQuery HTTP/1.1"
    assert request.headers["authorization"] == f"Bearer {TOKEN}"
    assert request.headers["content-type"] == request.headers["accept"] == "application/json"
    assert request.body.decode() == f'{{"args":[{names.to_json()}]}}'


@pytest.mark.parametrize("status", [301, 302, 303, 307, 308])
def test_a_redirect_is_not_followed(server: DataServer, status: int) -> None:
    with data_server("[]") as elsewhere:
        server.answer = lambda _: (status, {"location": elsewhere.url}, b"")
        with pytest.raises(RemoteDatasetError) as raised:
            names.exec(RemoteDataset(server.url, TOKEN))
        assert raised.value.status == status
        assert elsewhere.requests == []


@pytest.mark.parametrize("answer", [None, (500, {}, b""), (503, {"retry-after": "0"}, b"")])
def test_nothing_is_sent_twice(server: DataServer, answer: Any) -> None:
    server.answer = lambda _: answer
    with pytest.raises(RemoteDatasetError):
        Person.create(name="Moa").exec(RemoteDataset(server.url))
    assert len(server.requests) == 1


def test_a_silent_server(server: DataServer) -> None:
    server.answer = lambda _: time.sleep(0.5)
    with pytest.raises(RemoteDatasetUnreachableError, match="timed out") as raised:
        names.exec(RemoteDataset(server.url, timeout=0.05))
    assert raised.value.status == 0


@pytest.mark.parametrize(
    ("body", "message"),
    [
        (b"", "with an empty body"),
        (b"null", "not with null"),
        (b"{}", "not with an object"),
        (b"[1]", "has 1 for a row"),
        (b"[" * 3_000_000 + b"]" * 3_000_000, "cannot be read: the JSON is nested too deep"),
        (b"[" * 20_000 + b"]" * 20_000, "nested too deep|has a list for a row"),
        (b"[" + b"9" * 10_000 + b"]", "cannot be read: Exceeds the limit"),
        (b"[NaN]", "NaN is not JSON"),
        (b'[{"id": {"id": "x"}}]', "has an object for id"),
        (b'[{"id": "x", "name": {"__class__": "os"}}]', "for name, not a text"),
        (b"\xff\xfe", "not JSON"),
        (b'[{"id": "x", "name": "\\ud800"}]', "half of a surrogate pair"),
    ],
)
def test_an_answer_is_not_trusted(server: DataServer, body: bytes, message: str) -> None:
    server.answer = lambda _: (200, {}, body)
    with pytest.raises((AnswerError, RemoteDatasetError), match=message):
        names.exec(RemoteDataset(server.url))


@pytest.mark.parametrize("number", ["1e999", "-1e999", '"1"', "true"])
def test_a_number_is_a_number(server: DataServer, number: str) -> None:
    server.answer = lambda _: json_answer(200, f'[{{"id": "x", "count": {number}}}]')
    with pytest.raises(AnswerError, match=r"for count, not a (whole )?number"):
        Metric.select(lambda x: x.count).exec(RemoteDataset(server.url))


# --- the token


def test_the_token_is_nowhere_to_be_seen(server: DataServer) -> None:
    # Also when the server repeats what it was sent.
    text = json.dumps({"error": f"{TOKEN} is no good", "code": f"bad-{TOKEN}"})
    server.answer = lambda _: json_answer(401, text)
    user = {"x-linked-user-token": "user-s3cret", "DPoP": "pr00f"}
    store = RemoteDataset(server.url, TOKEN, headers=lambda _: user)
    seen = [repr(store), str(store), str(vars(store))]
    with pytest.raises(RemoteDatasetUnauthorizedError) as raised:
        names.exec(store)
    assert server.requests[0].headers["dpop"] == "pr00f"
    seen += [str(raised.value), repr(raised.value), str(vars(raised.value))]
    seen += traceback.format_exception(raised.value)
    store.url = closed_url()
    with pytest.raises(RemoteDatasetUnreachableError) as unreachable:
        names.exec(store)
    seen += traceback.format_exception(unreachable.value)
    for secret in (TOKEN, "user-s3cret", "pr00f"):
        assert not any(secret in text for text in seen)
    assert "*** is no good" in str(raised.value)
    with pytest.raises((TypeError, AttributeError, pickle.PicklingError)):
        pickle.dumps(store)


@pytest.mark.parametrize("token", ["s3cret\nX-Admin: 1", "s3cret\0", "s3cret€"])
def test_a_token_that_cannot_be_sent(token: str) -> None:
    with pytest.raises(QueryError) as raised:
        RemoteDataset("https://data.example.org", token)
    assert "s3cret" not in str(raised.value)


def test_a_url_with_a_password() -> None:
    with pytest.raises(QueryError) as raised:
        RemoteDataset("https://moa:s3cret@data.example.org")
    assert "s3cret" not in str(raised.value)


@pytest.mark.parametrize(
    "url", ["ftp://data.example.org", "data.example.org", "http://", "http://a:b"]
)
def test_a_url_that_is_none(url: str) -> None:
    with pytest.raises(RemoteDatasetUnreachableError):
        names.exec(RemoteDataset(url))


@pytest.mark.parametrize(
    "headers",
    [
        {"x-tenant": "s3\ncret"},
        {"x tenant": "s3cret"},
        {"x-tenant": 1},
        {"x-tenant": None},
        5,
        "a",
        {"x-tenant": "s3cret "},
    ],
)
def test_headers_that_cannot_be_sent(server: DataServer, headers: Any) -> None:
    with pytest.raises(DatasetError, match="headers gave") as raised:
        names.exec(RemoteDataset(server.url, TOKEN, headers=lambda _: headers))
    assert "cret" not in str(raised.value)
    assert not server.requests


@pytest.mark.parametrize("method", ["commit", "rollback"])
def test_a_transaction_ends_with_null(server: DataServer, method: str) -> None:
    server.answer = lambda _: json_answer(200, '"t-1"')
    with pytest.raises(RemoteDatasetError, match=f"answered {method} with .*, not null") as raised:
        getattr(RemoteDataset(server.url), method)("t-1")
    assert raised.value.outcome_unknown is (method == "commit")


def test_an_answer_about_another_node(server: DataServer) -> None:
    server.answer = lambda _: json_answer(
        200, '{"id":"urn:other","name":"Moa","deleted":[{"id":"urn:other"}],"count":1}'
    )
    store, user = RemoteDataset(server.url), get_query_context("user")
    writes: tuple[Any, ...] = (
        Person.create(name="Moa").with_id("urn:moa"),
        Person.update(name="Moa").for_(entity.p1),
        Person.upsert(name="Moa").for_(entity.p1),
        Person.update(name="Moa").for_(user),
        Person.upsert(name="Moa").for_(user),
        Person.delete([entity.p1, entity.p2]),
        Person.delete(user),
    )
    with use_query_context(user=entity.p1):
        for write in writes:
            with pytest.raises(AnswerError, match="urn:other"):
                write.exec(store)
    assert len(server.requests) == len(writes)


def test_what_was_not_sent_was_not_carried_out() -> None:
    with pytest.raises(RemoteDatasetUnreachableError) as raised:
        Person.create(name="Moa").exec(RemoteDataset(closed_url()))
    assert "may have been" not in str(raised.value)
    assert not raised.value.outcome_unknown


def test_a_transaction_inside_another(server: DataServer) -> None:
    ids = iter(("outer", "inner"))

    def answer(request: Any) -> Any:
        method = request.line.split()[1].rpartition("/")[2]
        if method == "ping":
            return json_answer(200, '{"supports": ["transactions"]}')
        if method == "beginTransaction":
            return json_answer(200, json.dumps(next(ids)))
        return json_answer(200, "[]" if method == "readQuery" else "null")

    server.answer = answer

    def nested() -> None:
        with LinkedStorage.transaction() as outer:
            names.exec(outer)
            with (
                pytest.warns(UserWarning, match="nothing to do with it"),
                LinkedStorage.transaction() as inner,
            ):
                names.exec(inner)
            raise KeyError("the outer one ends")

    with routing(RemoteDataset(server.url)), pytest.raises(KeyError):
        nested()
    ends = [
        (request.line.split()[1].rpartition("/")[2], json.loads(request.body)["args"])
        for request in server.requests
    ][-2:]
    assert ends == [("commit", ["inner"]), ("rollback", ["outer"])]


def test_no_header_is_repeated_in_an_error(server: DataServer) -> None:
    def answer(request: Any) -> Any:
        sent = " ".join(value for value in request.headers.values())
        text = json.dumps({"error": "x" * 960 + sent + " s3cret-key", "code": "k-ey-1234"})
        return json_answer(500, text)

    server.answer = answer
    more = {"authorization": "Basic s3cret-key", "x-key": "k-ey-1234"}
    with pytest.raises(RemoteDatasetError) as raised:
        names.exec(RemoteDataset(server.url, headers=lambda _: more))
    shown = f"{raised.value} {raised.value.code} {raised.value.detail} {raised.value!r}"
    assert "s3cret" not in shown
    assert "k-ey" not in shown


def test_a_sync_through_a_data_server_says_what_is_wrong(server: DataServer) -> None:
    server.answer = lambda _: json_answer(400, "{}")
    with pytest.raises(DatasetError, match="refuses `keepIncoming`"):
        sync_shape(Topic, RemoteDataset(server.url), force=True)


def test_a_grouped_query_is_for_the_server_to_judge(server: DataServer) -> None:
    query = Person.select(
        lambda p: {"hobby": p.hobby, "n": Expr.count(), "last": p.birth_date.max()}
    ).group_by("hobby")
    last = '{"__dt":"1990-04-01T00:00:00.000Z"}'
    server.answer = lambda _: json_answer(200, f'[{{"hobby":"Go","n":2,"last":{last}}}]')
    assert query.exec(RemoteDataset(server.url)) == [
        {"hobby": "Go", "n": 2, "last": datetime(1990, 4, 1, tzinfo=UTC)}
    ]
    assert json.loads(server.requests[0].body)["args"][0]["requires"] == ["groupBy", "max"]

    refusal = '{"error":"This store cannot do: groupBy","code":"unsupported-query-feature"}'
    server.answer = lambda _: json_answer(501, refusal)
    with pytest.raises(RemoteDatasetError, match="This store cannot do: groupBy") as raised:
        query.exec(RemoteDataset(server.url))
    assert raised.value.code == "unsupported-query-feature"
    assert raised.value.detail == "This store cannot do: groupBy"


def test_an_answer_that_breaks_off(server: DataServer) -> None:
    server.answer = lambda _: (200, {"content-length": "9"}, b"[]")
    with pytest.raises(RemoteDatasetUnreachableError, match="broke off") as raised:
        names.exec(RemoteDataset(server.url))
    assert raised.value.status == 0


def test_headers_add_and_do_not_replace(server: DataServer) -> None:
    server.answer = lambda _: json_answer(200, "[]")
    more = {"authorization": "Bearer other", "x-tenant": "acme"}
    names.exec(RemoteDataset(server.url, TOKEN, headers=lambda _: more))
    assert server.requests[0].headers["authorization"] == f"Bearer {TOKEN}"
    assert server.requests[0].headers["x-tenant"] == "acme"


# --- several backends


def test_two_backends_get_their_own_shapes() -> None:
    with data_server("[]") as people, data_server("[]") as metrics:
        LinkedStorage.set_default_dataset(RemoteDataset(people.url, "token-of-Person"))
        LinkedStorage.set_dataset_for_shapes(
            RemoteDataset(metrics.url, "token-of-Metric"), [Metric]
        )
        names.exec()
        Metric.select(lambda x: x.count).exec()
        names.exec()
    for server, name, count in ((people, "Person", 2), (metrics, "Metric", 1)):
        assert len(server.requests) == count
        for request in server.requests:
            assert json.loads(request.body)["args"][0]["shape"].endswith(f"/{name}")
            assert request.headers["authorization"] == f"Bearer token-of-{name}"


def test_awaited_queries_run_side_by_side(server: DataServer) -> None:
    together = threading.Barrier(2, timeout=5)

    def answer(request: Any) -> Any:
        subject = json.loads(request.body)["args"][0]["subject"]
        together.wait()
        return json_answer(200, json.dumps({"id": subject, "name": subject[-2:]}))

    server.answer = answer
    LinkedStorage.set_default_dataset(RemoteDataset(server.url))

    async def name_of(node: Any) -> str | None:
        user = get_query_context("reader")
        with use_query_context(reader=node):
            person = await names.for_(user)
            assert user.node == node
        assert person is not None
        return person.name

    async def both() -> list[str | None]:
        return list(await asyncio.gather(name_of(entity.p1), name_of(entity.p2)))

    assert asyncio.run(both()) == ["p1", "p2"]


# --- transactions


def transactional(supports: str = '["transactions"]') -> Any:
    answers = {
        "ping": f'{{"supports": {supports}}}',
        "beginTransaction": '"t-1"',
        "createQuery": '{"id": "ex:moa", "name": "Moa"}',
        "updateQuery": f'{{"id": "{entity.p1}", "bestFriend": {{"id": "ex:moa"}}}}',
    }

    def answer(request: Any) -> Any:
        return json_answer(200, answers.get(method_of(request), "null"))

    return answer


def method_of(request: Any) -> str:
    return str(request.line.split()[1].rpartition("/")[2])


def test_a_transaction_asks_first_whether_there_are_any(server: DataServer) -> None:
    server.answer = transactional()
    LinkedStorage.set_default_dataset(RemoteDataset(server.url))
    with LinkedStorage.transaction() as tx:
        assert server.requests == []
        moa = Person.create(name="Moa").exec(tx)
        Person.update(best_friend=moa).for_(entity.p1).exec(tx)
    sent = [method_of(request) for request in server.requests]
    assert sent == ["ping", "beginTransaction", "createQuery", "updateQuery", "commit"]
    assert b'"bestFriend":{"@id":"ex:moa"}' in server.requests[3].body
    assert server.requests[3].body.endswith(b',"txId":"t-1"}]}')


def test_an_awaited_transaction(server: DataServer) -> None:
    server.answer = transactional()
    LinkedStorage.set_default_dataset(RemoteDataset(server.url))

    async def write() -> None:
        async with LinkedStorage.transaction() as tx:
            await asyncio.to_thread(Person.create(name="Moa").exec, tx)
            raise TimeoutError

    with pytest.raises(TimeoutError):
        asyncio.run(write())
    assert method_of(server.requests[-1]) == "rollback"


def test_a_block_is_one_transaction() -> None:
    scope = LinkedStorage.transaction()
    with scope as tx:
        tx.rollback()
    with pytest.raises(TransactionEndedError, match="rolled back"):
        names.exec(tx)
    with pytest.raises(DatasetError), scope:
        pass


def test_starting_up(server: DataServer) -> None:
    server.answer = transactional("[]")
    store = RemoteDataset(server.url)
    LinkedStorage.set_default_dataset(store)
    assert server.requests == []
    LinkedStorage.init()
    assert store.info == {"supports": []}
    LinkedStorage.set_dataset_for_shapes(RemoteDataset(closed_url()), [Metric])
    with pytest.raises(RemoteDatasetUnreachableError):
        LinkedStorage.init()
