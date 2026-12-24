"""Syncing beside the cases of the contract: what is reported, and how failures are told."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Iterator
from typing import Any

import pytest

from fixtures.field_notes import Route, Section, Topic
from fixtures.shapes_layer import registered
from linked import (
    QueryError,
    aio,
    plan_sync,
    shape_hash,
    sync_shape,
    sync_shapes,
)


class Store:
    """Keeps the hashes of the shapes it gets."""

    def __init__(self) -> None:
        self.hashes: dict[str, str] = {}
        self.refuses = ""
        self.writes = 0

    def send(self, envelope: str, /) -> Any:
        query = json.loads(envelope)
        if "op" not in query:
            ids = query.get("subjects", self.hashes)
            return [{"id": id_, "shapeHash": self.hashes.get(id_)} for id_ in ids]
        self.writes += 1
        if query["op"] == "delete":
            for id_ in query["ids"]:
                self.hashes.pop(id_, None)
            return None
        id_ = query["data"]["__id"]
        if id_ == self.refuses:
            raise OSError("disk full")
        self.hashes[id_] = query["data"]["shapeHash"]
        return None


class AsyncStore(Store):
    async def send(self, envelope: str, /) -> Any:
        return super().send(envelope)


@pytest.fixture(autouse=True)
def two_shapes() -> Iterator[None]:
    with registered(["Topic", "Section"]):
        yield


def test_a_second_sync_writes_nothing() -> None:
    store = Store()
    assert sync_shapes(store)[-2:] == [Topic.__iri__, Section.__iri__]
    assert store.hashes[Topic.__iri__] == shape_hash(Topic)
    store.writes = 0
    assert sync_shapes(store) == []
    assert not sync_shape(Topic, store)
    assert store.writes == 0
    assert sync_shape(Topic, store, force=True)


def test_a_plan_writes_nothing_until_it_runs() -> None:
    store = Store()
    tasks = plan_sync(store)
    assert store.writes == 0
    assert tasks[-1].shape == Section.__iri__
    assert tasks[-1].action == "write"
    tasks[-1].run()
    assert store.hashes.keys() == {Section.__iri__}


def test_orphans_are_reported() -> None:
    store = Store()
    sync_shapes(store)
    gone = f"{Topic.__iri__}Gone"
    store.hashes[gone] = "x"
    assert [(task.action, task.shape) for task in plan_sync(store, orphans="owned_namespaces")] == [
        ("delete", gone)
    ]
    assert sync_shapes(store, orphans="owned_namespaces") == [gone]
    with pytest.raises(QueryError, match="orphans is"):
        plan_sync(store, orphans="ownedNamespaces")  # type: ignore[arg-type]


@pytest.mark.parametrize("kind", [Store, AsyncStore])
def test_failures_are_gathered(kind: type[Store]) -> None:
    store = kind()
    store.refuses = Topic.__iri__

    def sync() -> list[str]:
        if isinstance(store, AsyncStore):
            return asyncio.run(aio.sync_shapes(store))
        return sync_shapes(store)

    with pytest.raises(ExceptionGroup, match="some shapes were not synced") as failed:
        sync()
    (error,) = failed.value.exceptions
    assert isinstance(error, OSError)
    assert error.__notes__ == [f"while syncing the shape <{Topic.__iri__}>"]
    assert Section.__iri__ in store.hashes
    store.refuses = ""
    assert sync() == [Topic.__iri__]


def test_a_shape_that_cannot_be_written_stops_a_sync_before_it_writes() -> None:
    store = Store()
    with registered(["Topic", "Route"]):
        with pytest.raises(TypeError, match="SHACL has no form"):
            sync_shapes(store)
        with pytest.raises(TypeError, match="SHACL has no form"):
            sync_shape(Route, store)
    assert store.writes == 0


def test_an_asynchronous_dataset_is_told_apart() -> None:
    with pytest.raises(QueryError, match=r"linked\.aio"):
        sync_shapes(AsyncStore())
