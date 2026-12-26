"""Shapes written to stores as whole graphs, and which graphs those are."""

from __future__ import annotations

import json
import warnings
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from typing import Any

import pytest

import contract
from data_server import data_server, json_answer
from fixtures.field_notes import Topic
from fixtures.shapes_layer import ALL, registered
from linked import (
    AppShapes,
    Dataset,
    DatasetError,
    GraphQueryError,
    GraphTargets,
    LinkedStorage,
    QueryError,
    RemoteDataset,
    RoutedSyncError,
    RoutedSyncResult,
    ShapeCatalog,
    ShapeError,
    ShapeGraphsResult,
    get_graph_targets,
    graph_targets_from_env,
    set_graph_targets,
    shape_catalog,
    sync_shape_graphs,
    sync_shape_graphs_routed,
    sync_shapes,
)
from linked._graph_sync import graph_sync_targets
from linked.metamodel import NodeShape, PropertyShape
from linked.named_graphs import OntologyGraph
from stores import Stub, routing

SYNCS = contract.layer("sync")
CASES = {id: case for id, case in SYNCS.items() if case["sync"] == "shapes"}
FIELD_NOTES = "@example/Field_Notes"
APP = AppShapes("https://data.example.org/graph/shapes")


class Script(Stub):
    """Expects the exchanges of a case, those of all its stores in one row."""

    def __init__(self, name: str, exchanges: list[dict[str, Any]]) -> None:
        self.name = name
        self.exchanges = exchanges

    def answer(self, wire: str) -> Any:
        expected = self.exchanges.pop(0)
        assert expected.get("store", self.name) == self.name
        assert wire == expected["wire"]
        if (fails := expected.get("fails")) is None:
            return expected.get("answer")
        if "code" in fails:
            raise GraphQueryError(fails["code"], fails["message"])
        raise OSError(fails["message"])


class WithoutGraphs(Script):
    graph_query = Dataset.graph_query


@contextmanager
def graph_targets(shape_graph: str = "package") -> Iterator[None]:
    set_graph_targets(GraphTargets(shape_graph=shape_graph))
    try:
        yield
    finally:
        set_graph_targets(GraphTargets())


def shape_named(name: str) -> Any:
    built_in = {one.__name__: one for one in (NodeShape, PropertyShape, OntologyGraph)}
    return built_in.get(name) or ALL[name]


def as_wire(result: ShapeGraphsResult) -> dict[str, Any]:
    found = {
        "written": sorted(result.written),
        "skipped": sorted(result.skipped),
        "pruned": sorted(result.pruned),
        "cleaned": result.cleaned,
        "appGraph": result.app_graph,
        "defaultGraph": result.default_graph,
        "target": result.target,
        "fallback": result.fallback or None,
    }
    return {name: value for name, value in found.items() if value is not None}


def routed_as_wire(
    result: RoutedSyncResult[Any],
    failed: tuple[Exception, ...],
    one_as_wire: Callable[[Any], dict[str, Any]] = as_wire,
) -> dict[str, Any]:
    def graphs(found: Any) -> list[dict[str, str]]:
        return [
            {"dataset": f'Store "{one.dataset.name}"', "package": one.package, "graph": one.graph}
            for one in found
        ]

    return {
        "targets": [
            {"dataset": f'Store "{store.name}"', "result": one_as_wire(done)}  # type: ignore[attr-defined]
            for store, done in result.targets
        ],
        "pruned": graphs(result.pruned),
        "leftovers": graphs(result.leftovers),
        "failed": len(failed),
    }


def options_of(run: dict[str, Any]) -> dict[str, Any]:
    given = dict(run["options"])
    options = {"force": given.pop("force", False), "orphans": given.pop("orphanScope", "none")}
    if (packages := given.pop("packages", None)) is not None:
        options["packages"] = packages
    if (app := given.pop("appShapes", None)) is not None:
        options["app_shapes"] = AppShapes(app["graph"], app.get("package"))
    assert not given
    return options


@pytest.mark.parametrize("id", CASES)
def test_cases(id: str) -> None:
    case = CASES[id]
    target = case.get("targets", {}).get("shapeGraph", "package")
    with registered(case["registered"]), graph_targets(target), routing():
        exchanges: list[dict[str, Any]] = []
        kind = WithoutGraphs if id == "shape-graphs.default/no-method" else Script
        stores = {name: kind(name, exchanges) for name in case["stores"]}
        if routed := case.get("routed"):
            LinkedStorage.set_default_dataset(stores[routed["default"]])
            for name, shapes in routed["pins"].items():
                LinkedStorage.set_dataset_for_shapes(stores[name], map(shape_named, shapes))
            goes = graph_sync_targets()
            assert names_of(goes.datasets) == case["goesTo"]["stores"]
            assert names_of(goes.app_shapes) == case["goesTo"]["appShapes"]
            found = {package: names_of(datasets) for package, datasets in goes.shapes.items()}
            assert found == case["goesTo"]["shapes"]
        for run in case["runs"]:
            exchanges[:] = run["exchanges"]
            with warnings.catch_warnings(record=True) as told:
                warnings.simplefilter("always")
                if routed:
                    run_routed(run)
                else:
                    run_one(run, stores["main"])
            assert not exchanges
            assert len(told) == len(run.get("warnings", []))


def names_of(datasets: Any) -> list[str]:
    return [dataset.name for dataset in datasets]


def run_one(run: dict[str, Any], store: Dataset) -> None:
    if error := run.get("error"):
        with pytest.raises((OSError, GraphQueryError)) as raised:
            sync_shape_graphs(store, **options_of(run))
        assert str(raised.value) in error["message"]
    else:
        assert as_wire(sync_shape_graphs(store, **options_of(run))) == run["result"]


def run_routed(run: dict[str, Any]) -> None:
    failed: tuple[Exception, ...] = ()
    try:
        result = sync_shape_graphs_routed(**options_of(run))
    except RoutedSyncError as error:
        result, failed = error.result, error.exceptions
    expected = run["result"]
    assert routed_as_wire(result, failed) == {**expected, "failed": len(expected["failed"])}
    assert all("while syncing shapes to" in one.__notes__[0] for one in failed)


# --- without the contract


class Memory(Stub):
    """Keeps the records of the graphs that it is sent."""

    def __init__(self) -> None:
        self.records: dict[str, dict[str, Any]] = {}
        self.sent: list[dict[str, Any]] = []

    def answer(self, wire: str) -> Any:
        query = json.loads(wire)
        if "kind" not in query:
            is_record = query["shape"].endswith("ShapesGraph")
            return list(self.records.values()) if is_record else []
        self.sent.append(query)
        graph = query["graph"]
        if query["kind"] == "graph_drop":
            del self.records[graph]
        else:
            record = self.records.setdefault(graph, {"id": graph})
            record.update(query["record"], contentHash=query["contentHash"])
        return {"graph": graph, "changed": True}


@pytest.mark.parametrize("target", ["package", "https://example.org/graph/shapes"])
def test_a_second_sync_writes_nothing(target: str) -> None:
    store = Memory()
    with registered(["Topic", "Part"]), graph_targets(target):
        first = sync_shape_graphs(store, app_shapes=APP)
        assert first.target == target
        assert FIELD_NOTES in first.written
        assert first.app_graph == "written"
        sent = len(store.sent)
        second = sync_shape_graphs(store, app_shapes=APP)
        assert (second.written, second.app_graph) == ((), "skipped")
        assert set(second.skipped) == set(first.written)
        assert len(store.sent) == sent
        assert sync_shape_graphs(store, force=True).written == first.written


def test_shapes_go_through_a_data_server() -> None:
    store = Memory()

    def answer(request: Any) -> Any:
        wire = json.dumps(json.loads(request.body)["args"][0])
        return json_answer(200, json.dumps(store.answer(wire)))

    with data_server(answer) as server, registered(["Topic"]):
        done = sync_shape_graphs(RemoteDataset(server.url), packages=[FIELD_NOTES])
    assert done.written == (FIELD_NOTES,)
    (query,) = store.sent
    assert query["kind"] == "graph_create"
    assert "Topic" in query["content"]["text"]


def test_a_data_server_does_not_clean_the_default_graph() -> None:
    def answer(request: Any) -> Any:
        query = json.loads(request.body)["args"][0]
        if query.get("op") == "delete":
            return json_answer(400, '{"error":"keepIncoming is not allowed"}')
        if "kind" in query:
            return json_answer(200, json.dumps({"graph": query["graph"], "changed": True}))
        is_record = query["shape"].endswith("ShapesGraph")
        rows = [] if is_record else [{"id": Topic.__iri__, "shapeHash": "old"}]
        return json_answer(200, json.dumps(rows))

    with data_server(answer) as server, registered(["Topic"]):
        with pytest.raises(DatasetError, match=r"Topic> from the default graph.*keepIncoming"):
            sync_shape_graphs(RemoteDataset(server.url), packages=[FIELD_NOTES])
        with pytest.raises(ExceptionGroup) as raised:
            sync_shapes(RemoteDataset(server.url))
        assert "with sync_shape_graphs()" in str(raised.value.exceptions[0])


def test_a_server_without_graph_queries_cannot_get_shapes() -> None:
    def answer(request: Any) -> Any:
        query = json.loads(request.body)["args"][0]
        if "kind" in query:
            return json_answer(501, '{"error":"no graphs","code":"unsupported-query-kind"}')
        refused = query.get("op") == "delete"
        return json_answer(400, '{"error":"no"}') if refused else json_answer(200, "[]")

    with (
        data_server(answer) as server,
        registered(["Topic"]),
        pytest.raises(ExceptionGroup) as raised,
    ):
        sync_shape_graphs(RemoteDataset(server.url))
    assert "the store has no queries of whole graphs" in raised.value.__notes__[0]


def test_a_failure_keeps_what_was_done() -> None:
    class Broken(Stub):
        def answer(self, wire: str) -> Any:
            raise OSError("no disk")

    good = Memory()
    with registered(["Topic"]), routing(good):
        LinkedStorage.set_dataset_for_shapes(Broken(), [Topic])
        with pytest.raises(RoutedSyncError, match="not synced to every store") as raised:
            sync_shape_graphs_routed()
    ((store, done),) = raised.value.result.targets
    assert store is good
    assert FIELD_NOTES in done.written
    group = raised.value.subgroup(OSError)
    assert isinstance(group, RoutedSyncError)
    assert group.result is raised.value.result


def test_without_a_store_nothing_is_written() -> None:
    with registered(["Topic"]), routing():
        assert sync_shape_graphs_routed() == RoutedSyncResult()


def test_wrong_options() -> None:
    store = Memory()
    with registered([]):
        with pytest.raises(QueryError, match="'@example/lost'; import"):
            sync_shape_graphs(store, packages=["@example/lost"])
        with pytest.raises(QueryError, match="a list of names"):
            sync_shape_graphs(store, packages="acme")
        with pytest.raises(QueryError, match="orphans is"):
            sync_shape_graphs(store, orphans="owned")  # type: ignore[arg-type]
        with pytest.raises(ShapeError, match="no shapes are declared"):
            sync_shape_graphs(store, orphans="all")
        with (
            shape_catalog(ShapeCatalog.from_([])),
            pytest.raises(ShapeError, match="outside shape_catalog"),
        ):
            sync_shape_graphs(store)
    assert not store.sent


# --- which graphs

TARGETS = {
    id: case
    for id, case in contract.layer("config").items()
    if id.partition("/")[0] == "config.graph-targets"
}


@pytest.mark.parametrize("id", TARGETS)
def test_targets_of_the_contract(id: str) -> None:
    case = TARGETS[id]
    if "error" in case:
        with pytest.raises(DatasetError):
            graph_targets_from_env(case["env"])
        return
    expected = {"ontologyGraph": "package", "shapeGraph": "package", **case["result"]}
    found = graph_targets_from_env(case["env"])
    assert {"ontologyGraph": found.ontology_graph, "shapeGraph": found.shape_graph} == expected


def test_targets(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LINKED_SHAPE_GRAPH", "urn:graph:shapes")
    assert graph_targets_from_env().shape_graph == "urn:graph:shapes"
    assert get_graph_targets() == GraphTargets()  # reading them does not set them
    for wrong in ("shapes", "https://linked.cm/pkg/a/graph/shapes", "urn:x-arq:UnionGraph", 1):
        with pytest.raises(DatasetError, match="shape_graph"):
            GraphTargets(shape_graph=wrong)  # type: ignore[arg-type]
    with pytest.raises(DatasetError, match="each needs a graph of its own"):
        GraphTargets("urn:graph:all", "urn:graph:all")
