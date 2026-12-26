"""Every case of the contract's `shapes` layer gives its exact answer, text or exchanges."""

from __future__ import annotations

import importlib
import pkgutil
from collections.abc import Iterable
from typing import Any

import pytest

import contract
import shapes_corpus
from fixtures.shapes_layer import registered
from linked import (
    LinkedError,
    Node,
    One,
    Package,
    PropertyInfo,
    Shape,
    ShapeError,
    ShapeInfo,
    literal_property,
    plan_sync,
    sync_shape,
)
from linked._hash import hash_of, hashed_text
from stores import Stub, routing

for module in pkgutil.iter_modules(shapes_corpus.__path__, "shapes_corpus."):
    importlib.import_module(module.name)

EXPECTED: dict[str, dict[str, Any]] = {
    case["id"]: case
    for feature in contract.read("features.json")["features"]
    if feature["layer"] == "shapes"
    for case in contract.cases("shapes", feature["id"])
}
IS_SYNC = {id_: id_.startswith("shape-sync.") for id_ in EXPECTED}
FIXTURES = contract.read("shapes-layer.json")["registered"]["fixtures"]


def fixtures_of(id_: str) -> list[str]:
    names: list[str] = EXPECTED[id_].get("registered", FIXTURES)
    return names


def test_every_case_is_written() -> None:
    assert sorted(EXPECTED.keys() - shapes_corpus.CASES.keys()) == []
    assert sorted(shapes_corpus.CASES.keys() - EXPECTED.keys()) == []


@pytest.mark.parametrize("id_", [id_ for id_ in EXPECTED if not IS_SYNC[id_]])
def test_answer(id_: str) -> None:
    expected, call = EXPECTED[id_], shapes_corpus.CASES[id_]
    with registered(fixtures_of(id_)):
        if "error" in expected:
            with pytest.raises(LinkedError):
                call()
        elif "result" in expected:
            assert plain(call()) == expected["result"]
        elif "turtle" in expected:
            assert call() == expected["turtle"]
        else:
            iri, data = call()
            assert hashed_text(iri, data) == expected["canonical"]
            assert hash_of(iri, data) == expected["hash"]


def plain(answer: object) -> object:
    """An answer the way the contract writes it."""
    if isinstance(answer, type) and issubclass(answer, Shape):
        return answer.__iri__
    if isinstance(answer, (ShapeInfo, PropertyInfo, Node)):
        return answer.id
    if isinstance(answer, Package):
        return answer.name
    if isinstance(answer, Iterable) and not isinstance(answer, str):
        return [plain(item) for item in answer]
    return answer


# --- syncing --------------------------------------------------------------------------------


class StoreError(Exception):
    pass


class Store(Stub):
    """Gives the answers of a case, to exactly the queries that the case has."""

    def __init__(self) -> None:
        self.expected: list[dict[str, Any]] = []

    def expect(self, exchanges: Iterable[dict[str, Any]]) -> None:
        self.expected = list(exchanges)

    def answer(self, wire: str) -> Any:
        assert self.expected, wire
        exchange = self.expected.pop(0)
        assert wire == exchange["wire"]
        if "fails" in exchange:
            raise StoreError(exchange["fails"])
        return exchange.get("answer")


class Sync:
    """Syncs with a store that is named."""

    store = Store()

    def one(self, shape: Any, **options: Any) -> Any:
        return lambda: sync_shape(shape, self.store, **options)

    def all(self, **options: Any) -> Any:
        return [task.run for task in plan_sync(self.store, **options)]


class RoutedSync(Sync):
    """The same with the store that `LinkedStorage` has for `NodeShape`."""

    def one(self, shape: Any, **options: Any) -> Any:
        return lambda: sync_shape(shape, **options)

    def all(self, **options: Any) -> Any:
        return [task.run for task in plan_sync(**options)]


def as_list(planned: Any) -> list[Any]:
    return planned if isinstance(planned, list) else [planned]


def run_all(planned: Any) -> None:
    for run in as_list(planned):
        run()


@pytest.mark.parametrize("kind", [Sync, RoutedSync])
@pytest.mark.parametrize("id_", [id_ for id_ in EXPECTED if IS_SYNC[id_]])
def test_sync(id_: str, kind: type[Sync]) -> None:
    expected, call = EXPECTED[id_], shapes_corpus.CASES[id_]
    sync = kind()
    with registered(fixtures_of(id_)), routing(sync.store):
        sync.store.expect(expected.get("plan", ()))
        if "error" in expected:
            with pytest.raises((LinkedError, StoreError)):
                run_all(call(sync))
            assert not sync.store.expected
            return
        planned = call(sync)
        assert not sync.store.expected
        tasks = as_list(planned)
        assert len(tasks) == len(expected["tasks"])
        for run, task in zip(tasks, expected["tasks"], strict=True):
            sync.store.expect(task["exchanges"])
            if "rejects" in task:
                with pytest.raises((LinkedError, StoreError)):
                    run()
            else:
                run()
            assert not sync.store.expected


def test_a_shape_that_cannot_be_written_is_not_deleted() -> None:
    with registered([]):

        class Loose(Shape, package="loose"):
            name: One[str] = literal_property(path="nowhere:name")

        # The store expects nothing, so a delete would fail.
        with pytest.raises(ShapeError, match=r"Loose <.*> cannot be written: .*nowhere"):
            sync_shape(Loose, Store(), force=True)
