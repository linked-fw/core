"""The contract's cases of the store: each request and answer, over real HTTP."""

from __future__ import annotations

import json
import warnings
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest

import contract
import corpus
from data_server import DataServer, Request, closed_url, data_server, json_answer
from fixtures.people import Person
from linked import (
    DatasetError,
    GraphQueryError,
    LinkedError,
    LinkedStorage,
    Node,
    RemoteDataset,
    RemoteDatasetError,
    RemoteDatasetUnauthorizedError,
    RemoteDatasetUnreachableError,
    UnresolvedContextError,
    set_query_context,
    use_query_context,
)
from stores import routing

corpus.load()
CASES = contract.layer("store")
HEADERS = contract.read("store.json")["headers"]
ERRORS = {
    error.__name__: error
    for error in (
        GraphQueryError,
        RemoteDatasetError,
        RemoteDatasetUnauthorizedError,
        RemoteDatasetUnreachableError,
        UnresolvedContextError,
    )
}
METHODS = {
    "readQuery": "read_query",
    "createQuery": "create_query",
    "updateQuery": "update_query",
    "deleteQuery": "delete_query",
    "graphQuery": "graph_query",
}


ONE_NODE = {"context/subject"}


def with_tagged_dates(answer: Any) -> Any:
    """Dates as the contract writes them. The store leaves them as they came: the reader of a
    result knows what each property holds."""
    if isinstance(answer, list):
        return [with_tagged_dates(item) for item in answer]
    if not isinstance(answer, dict):
        return answer
    if answer.keys() == {"__dt"}:
        return {"@type": "xsd:dateTime", "@value": answer["__dt"]}
    return {key: with_tagged_dates(item) for key, item in answer.items()}


class Play:
    def __init__(self, server: DataServer, case: dict[str, Any]) -> None:
        self.names = {"{base}": server.url, "{closed}": closed_url()}
        self.server = server
        self.expected: list[dict[str, Any]] = []
        self.wrong: list[str] = []
        server.answer = self.answer
        config = self.filled(case["config"])
        self.store = RemoteDataset.from_config(config)
        self.store.headers = self.user_token(case.get("userToken"))

    def filled(self, value: Any) -> Any:
        text = json.dumps(value)
        for name, url in self.names.items():
            text = text.replace(name, url)
        return json.loads(text)

    def user_token(self, given: dict[str, Any] | None) -> Any:
        def headers(url: str) -> Any:
            assert given is not None
            assert url.startswith(self.names["{base}"])
            if given.get("throws"):
                raise OSError("no key")
            return given["answers"] if given["context"] == "http" else None

        return headers if given else None

    def answer(self, request: Request) -> Any:
        """Notes what is wrong, since an error in the server is not one of the test."""
        if not self.expected:
            self.wrong.append(f"not expected: {request.line}")
            return None
        exchange = self.expected.pop(0)
        wanted, answer = exchange["request"], exchange["answer"]
        got = {
            "line": request.line,
            "headers": {name: request.headers.get(name) for name in HEADERS},
            "body": request.body.decode(),
        }
        want = {
            "line": f"{wanted['method']} {wanted['path']} HTTP/1.1",
            "headers": {name: wanted["headers"].get(name) for name in HEADERS},
            "body": wanted["body"],
        }
        if got != want:
            self.wrong.append(f"{got} is not {want}")
        if answer == "closed":
            return None
        if answer == "closed-in-headers":
            return b"HTTP/1.1 200 OK\r\ncontent-len"
        body = answer.get("body", "").encode()
        headers = dict(answer.get("headers", {}))
        if answer.get("cut"):  # more is promised than comes
            headers["content-length"] = str(len(body) + 1)
        return answer["status"], headers, body

    def call(self, step: dict[str, Any]) -> Any:
        store = self.store
        match step["call"]:
            case "query":
                query = {**corpus.CASES, **corpus.REFUSED}[step["query"]]()
                method = f"{query._kind}_query"
                # They are what they are when the query is sent, not when it was made.
                contexts = {name: Node(iri) for name, iri in step.get("contexts", {}).items()}
                with use_query_context(**contexts):
                    try:
                        return getattr(store, method)(query)
                    finally:
                        set_query_context("user", None)  # some queries set it
            case "init":
                together = step.get("together", 1)
                with ThreadPoolExecutor(together) as pool:
                    first, *others = [pool.submit(store.init).result for _ in range(together)]
                    value = first()
                    assert all(other() == value for other in others)
                assert store.info == value
                return value
            case "beginTransaction":
                return store.begin_transaction()
            case "commit":
                return store.commit(*step["args"])
            case "rollback":
                return store.rollback(*step["args"])
        raise AssertionError(step["call"])

    def step(self, step: dict[str, Any]) -> None:
        self.expected = self.filled(step.get("exchanges", []))
        if "error" in step:
            self.fails(self.filled(step["error"]), step)
        elif step.get("library") in ("error", "unknown"):
            self.fails({"name": "RemoteDatasetError"}, step)
        else:
            value = step.get("value")
            if value is None and not step["exchanges"] and step["query"] not in ONE_NODE:
                value = []  # many nodes are a list here, also when the query waits for a context
            assert with_tagged_dates(self.call(step)) == value
        assert not self.wrong
        assert not self.expected
        assert list(self.store.supports) == step["supports"]

    def fails(self, error: dict[str, Any], step: dict[str, Any]) -> None:
        with pytest.raises(ERRORS.get(error["name"], LinkedError)) as raised:
            self.call(step)
        found = raised.value
        if error["name"] in ERRORS:
            assert type(found) is ERRORS[error["name"]]
        for name in ("url", "status", "graph"):
            if name in error:
                assert getattr(found, name) == error[name]
        if error["name"] != "Error":
            assert getattr(found, "code", None) == error.get("code")
        if "detail" in error:
            assert getattr(found, "detail", None) == error["detail"]
        if "cause" in error:
            assert type(found.__cause__).__name__ == error["cause"]["name"]
            assert getattr(found.__cause__, "status", None) == error["cause"]["status"]
        # The same words, but for the name of the class before them.
        message = error.get("message", "").removeprefix("RemoteDataset: ")
        is_unknown = isinstance(found, DatasetError) and found.outcome_unknown
        # What becomes of a commit is in the case, not in the error of the store.
        assert is_unknown is (step.get("library") == "unknown")
        if "http" in message and "This dataset" not in message and "without a tr" not in message:
            assert str(found) == message + "; it may have been carried out" * is_unknown
        start = error.get("messageStart", "").removeprefix("RemoteDataset: ")
        assert str(found).startswith(start)


@pytest.mark.parametrize("case", CASES)
def test_store(case: str) -> None:
    with data_server() as server, warnings.catch_warnings():
        # A hook that fails gives a warning, see test_remote.py.
        warnings.simplefilter("ignore")
        play = Play(server, CASES[case])
        for step in CASES[case]["steps"]:
            play.step(step)


COMMITS = [
    (name, step["library"], step["exchanges"][0]["answer"])
    for name, case in CASES.items()
    for step in case["steps"]
    if step["call"] == "commit" and "library" in step
]


@pytest.mark.parametrize(("case", "state", "answer"), COMMITS)
def test_what_is_known_after_a_commit(case: str, state: str, answer: Any) -> None:
    with data_server() as server, routing(), warnings.catch_warnings():
        warnings.simplefilter("ignore")
        play = Play(server, CASES[case])

        def respond(request: Request) -> Any:
            method = request.line.split()[1].rpartition("/")[2]
            if method == "commit":
                play.expected = [{"request": COMMIT, "answer": answer}]
                return play.answer(request)
            return json_answer(200, ANSWERS.get(method, "null"))

        server.answer = respond
        LinkedStorage.set_default_dataset(play.store)
        transaction = LinkedStorage.begin()
        Person.create(name="Moa").exec(transaction)
        with pytest.raises(DatasetError) as raised:
            transaction.commit()
        assert raised.value.outcome_unknown is (state == "unknown")
        assert transaction.state == {"rolledBack": "rolled_back"}.get(state, state)


COMMIT = {"method": "POST", "path": "", "headers": {}, "body": ""}
ANSWERS = {
    "ping": '{"supports": ["transactions"]}',
    "beginTransaction": '"t-1"',
    "createQuery": '{"id": "ex:moa", "name": "Moa"}',
}
