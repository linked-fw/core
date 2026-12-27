"""Ontologies written to stores, and the Turtle files they are read from."""

from __future__ import annotations

import builtins
import json
import re
import warnings
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pytest

import contract
from data_server import data_server, json_answer
from fixtures.shapes_layer import registered
from linked import (
    Dataset,
    DatasetError,
    GraphTargets,
    LinkedStorage,
    OntologiesResult,
    OntologyDeclaration,
    Package,
    QueryError,
    RemoteDataset,
    RemoteDatasetError,
    RoutedSyncError,
    RoutedSyncResult,
    ShapeCatalog,
    ShapeError,
    ontology,
    set_graph_targets,
    shape_catalog,
    sync_ontologies,
    sync_ontologies_routed,
)
from linked._graph_sync import graph_sync_targets, sha256
from linked._turtle_reader import n_triples
from linked.ontologies import linked_core
from stores import Stub, routing
from test_shape_graphs import Script, names_of, routed_as_wire, shape_named

SYNCS = contract.layer("sync")
CASES = {id: case for id, case in SYNCS.items() if case["sync"] == "ontologies"}
TURTLE = contract.layer("turtle")
RDFS = "@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .\n"
BIRDS = {
    "package": "@example/birds",
    "name": "birds",
    "namespace": "https://example.org/ont/birds/",
    "files": {"../data/birds.ttl": RDFS + "<urn:Owl> rdfs:subClassOf <urn:Bird> .\n"},
}


# --- Turtle


@pytest.mark.parametrize("id", TURTLE)
def test_turtle(id: str) -> None:
    case = TURTLE[id]
    files = case["files"]
    assert sha256("linked-ontology-sync/2\n" + "\n".join(files)) == case["hash"]
    names = [f"file {number}" for number in range(len(files))]
    if case.get("refused") or id == "turtle.other/graph":
        # The contract leaves it to the library whether it reads a graph with a name.
        with pytest.raises(SyntaxError, match=f"file {len(files) - 1}"):
            n_triples(files, names)
        return
    found = n_triples(files, names)
    # The triples in a list have no order that every reader has.
    if id == "turtle.blank-nodes/collection":
        assert same_graph(found, case["nTriples"])
    else:
        assert renumbered(found) == renumbered(case["nTriples"])
    pairs = re.findall(r"^<(\S+)> <\S+#subClassOf> <(\S+)> \.$", found, re.MULTILINE)
    assert [{"s": s, "o": o} for s, o in pairs] == case["subClassOf"]


def renumbered(text: str) -> str:
    labels: dict[str, str] = {}
    return re.sub(r"_:\w+", lambda m: labels.setdefault(m[0], f"_:n{len(labels)}"), text)


def same_graph(one: str, other: str) -> bool:
    import pyoxigraph as ox

    def graph(text: str) -> ox.Dataset:
        found = ox.Dataset(ox.parse(text, format=ox.RdfFormat.N_TRIPLES))
        found.canonicalize(ox.CanonicalizationAlgorithm.UNSTABLE)
        return found

    return graph(one) == graph(other)


def test_labels_belong_to_their_file() -> None:
    text = '_:x <urn:p> "{}" . _:x <urn:p> "{}" .'
    found = n_triples([text.format(1, 2), text.format(3, 3)], ["a", "b"])
    assert found == '_:b0 <urn:p> "1" .\n_:b0 <urn:p> "2" .\n_:b1 <urn:p> "3" .\n'
    assert found == n_triples([text.format(1, 2), text.format(3, 3)], ["a", "b"])


# --- the cases


@pytest.fixture(autouse=True)
def no_data_root(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DATA_ROOT", raising=False)


@contextmanager
def ontologies(given: list[dict[str, Any]], root: Path) -> Iterator[None]:
    """Only these ontologies, with their files."""
    before = dict(ontology._registered)
    ontology._registered.clear()
    try:
        for one in given:
            place = root / re.sub(r"\W", "-", one["package"]) / "src" / "module.py"
            for file, text in one.get("files", {}).items():
                path = place.parent / file
                path.parent.mkdir(parents=True, exist_ok=True)
                if not one.get("unreadable"):
                    path.write_bytes(text.encode())
            place.parent.mkdir(parents=True, exist_ok=True)
            declared = OntologyDeclaration(
                name=one["name"],
                namespace=one["namespace"],
                terms={},
                data=list(one.get("files", {})) or None,
            )
            Package(one["package"]).register_ontologies([declared], str(place))
        yield
    finally:
        ontology._registered.clear()
        ontology._registered.update(before)


@contextmanager
def ontology_target(target: str = "package") -> Iterator[None]:
    set_graph_targets(GraphTargets(ontology_graph=target))
    try:
        yield
    finally:
        set_graph_targets(GraphTargets())


class Trying(Script):
    """Knows the name that a trial takes from the first query that has it."""

    token = ""

    def __init__(self, name: str, exchanges: list[dict[str, Any]], data_root: str | None) -> None:
        super().__init__(name, exchanges)
        self.data_root = data_root

    def answer(self, wire: str) -> Any:
        expected = self.exchanges[0]
        if "{token}" in expected["wire"]:
            if "-{token}-data" in expected["wire"] and "graph_create" in expected["wire"]:
                name = re.search(r"inference-probe-([a-z0-9]+)-data", wire)
                assert name
                self.token = name[1]
            filled = json.dumps(expected).replace("{token}", self.token)
            self.exchanges[0] = json.loads(filled)
        return super().answer(wire)


class WithoutGraphs(Trying):
    graph_query = Dataset.graph_query


def options_of(run: dict[str, Any]) -> dict[str, Any]:
    names = {"orphanScope": "orphans"}
    return {names.get(name, name): value for name, value in run["options"].items()}


def as_wire(result: OntologiesResult) -> dict[str, Any]:
    return {
        "written": list(result.written),
        "skipped": list(result.skipped),
        "pruned": list(result.pruned),
        "target": result.target,
    }


@pytest.mark.parametrize("id", CASES)
def test_cases(id: str, tmp_path: Path) -> None:
    case = CASES[id]
    target = case.get("targets", {}).get("ontologyGraph", "package")
    with (
        ontologies(case.get("ontologies", []), tmp_path),
        registered(case.get("registered", [])),
        ontology_target(target),
        routing(),
    ):
        exchanges: list[dict[str, Any]] = []
        stores = {
            name: (WithoutGraphs if about.get("graphQueries") == "missing" else Trying)(
                name, exchanges, about.get("dataRoot")
            )
            for name, about in case["stores"].items()
        }
        if routed := case.get("routed"):
            if routed["default"]:
                LinkedStorage.set_default_dataset(stores[routed["default"]])
            for name, shapes in routed["pins"].items():
                LinkedStorage.set_dataset_for_shapes(stores[name], map(shape_named, shapes))
            goes = graph_sync_targets()
            assert names_of(goes.datasets) == case["goesTo"]["stores"]
            assert names_of(goes.app_shapes) == case["goesTo"]["appShapes"]
            for found, expected in (
                (goes.shapes, case["goesTo"]["shapes"]),
                (goes.ontologies, case["goesTo"]["ontologies"]),
            ):
                assert {name: names_of(datasets) for name, datasets in found.items()} == expected
        for run in case["runs"]:
            exchanges[:] = run["exchanges"]
            with warnings.catch_warnings(record=True) as told:
                warnings.simplefilter("always")
                if routed:
                    run_routed(run)
                else:
                    run_one(run, stores["main"])
            assert not exchanges
            assert len(told) == len(run.get("warnings", [])), [str(one.message) for one in told]


def run_one(run: dict[str, Any], store: Dataset) -> None:
    if "error" in run:
        with pytest.raises((OSError, DatasetError)):
            sync_ontologies(store, **options_of(run))
    else:
        assert as_wire(sync_ontologies(store, **options_of(run))) == run["result"]


def run_routed(run: dict[str, Any]) -> None:
    failed: tuple[Exception, ...] = ()
    try:
        result = sync_ontologies_routed(**options_of(run))
    except RoutedSyncError as error:
        result, failed = error.result, error.exceptions
    expected = run["result"]
    assert routed_as_wire(result, failed, as_wire) == {
        **expected,
        "failed": len(expected["failed"]),
    }
    assert all("while syncing ontologies to" in one.__notes__[0] for one in failed)


# --- without the contract


class Memory(Stub):
    """Keeps the records of the graphs that it is sent, and infers from them."""

    def __init__(self) -> None:
        self.records: dict[str, dict[str, Any]] = {}
        self.sent: list[dict[str, Any]] = []
        self.tried: list[str] = []

    def answer(self, wire: str) -> Any:
        query = json.loads(wire)
        if query.get("op") == "ask":
            return True
        if "kind" not in query:
            is_record = query["shape"].endswith("OntologyGraph")
            return list(self.records.values()) if is_record else []
        graph = query["graph"]
        (self.tried if "inference-probe" in graph else self.sent).append(
            graph if "inference-probe" in graph else query
        )
        if query["kind"] == "graph_drop":
            self.records.pop(graph, None)
        else:
            record = self.records.setdefault(graph, {"id": graph})
            record.update(query["record"], contentHash=query.get("contentHash"))
        return {"graph": graph, "changed": True}


@pytest.mark.parametrize("target", ["package", "https://example.org/graph/ontology"])
def test_a_second_sync_writes_nothing(target: str, tmp_path: Path) -> None:
    store = Memory()
    with ontologies([BIRDS], tmp_path), ontology_target(target):
        assert sync_ontologies(store).written == ("@example/birds",)
        # What the trial made is gone.
        assert len(store.records) == 1
        again = sync_ontologies(store)
        assert (again.written, again.skipped) == ((), ("@example/birds",))
        assert len(store.sent) == 1
        assert sync_ontologies(store, force=True).written == ("@example/birds",)


@pytest.mark.parametrize("is_unknown", [False, True])
def test_a_trial_without_its_class_removes_its_graphs(is_unknown: bool, tmp_path: Path) -> None:
    """A class that was refused is not there, and one that may be there is removed first."""

    class Refusing(Memory):
        updates = 0

        def answer(self, wire: str) -> Any:
            query = json.loads(wire)
            if query.get("op") == "ask":
                return False
            if query.get("op") == "update":
                self.updates += 1
                raise RemoteDatasetError("no", "http://data", 500, outcome_unknown=is_unknown)
            return super().answer(wire)

    store = Refusing()
    with ontologies([BIRDS], tmp_path), pytest.warns(Warning, match="no"):
        sync_ontologies(store)
    assert store.updates == 1 + is_unknown
    # The graphs of a class that could not be removed stay: they tell the next trial.
    assert len(store.records) == (3 if is_unknown else 1)


def test_the_trial_is_under_the_data_root(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATA_ROOT", "https://data.example.org/")
    store = Memory()
    with ontologies([BIRDS], tmp_path):
        sync_ontologies(store)
    assert store.tried
    assert all(graph.startswith("https://data.example.org/graph/import/") for graph in store.tried)


def test_ontologies_go_through_a_data_server(tmp_path: Path) -> None:
    store = Memory()

    def answer(request: Any) -> Any:
        return json_answer(200, json.dumps(store.answer(json.dumps(request_query(request)))))

    with data_server(answer) as server, ontologies([BIRDS], tmp_path):
        assert sync_ontologies(RemoteDataset(server.url)).written == ("@example/birds",)
    (query,) = store.sent
    assert query["record"] == {"package": "@example/birds", "sources": ["data/birds.ttl"]}
    assert query["content"]["text"].startswith("<urn:Owl>")


def request_query(request: Any) -> Any:
    return json.loads(request.body)["args"][0]


def test_a_server_without_graph_queries(tmp_path: Path) -> None:
    def answer(request: Any) -> Any:
        if "kind" in request_query(request):
            return json_answer(501, '{"error":"no graphs","code":"unsupported-query-kind"}')
        return json_answer(200, "[]")

    with (
        data_server(answer) as server,
        ontologies([BIRDS], tmp_path),
        pytest.raises(DatasetError, match="no queries of whole graphs"),
    ):
        sync_ontologies(RemoteDataset(server.url))


def test_the_hash_is_of_the_file_as_it_is(tmp_path: Path) -> None:
    text = "<urn:Owl> <urn:p>\r\n <urn:Bird> .\r\n"
    store = Memory()
    with ontologies([{**BIRDS, "files": {"birds.ttl": text}}], tmp_path):
        sync_ontologies(store)
    assert store.sent[0]["contentHash"] == sha256("linked-ontology-sync/2\n" + text)


def test_a_file_that_is_no_turtle_is_named(tmp_path: Path) -> None:
    given = [{**BIRDS, "files": {"birds.ttl": "birds"}}]
    with (
        ontologies(given, tmp_path),
        pytest.warns(UserWarning, match=r"@example/birds are not synced.*birds\.ttl: "),
    ):
        assert sync_ontologies(Memory()).skipped == ("@example/birds",)


def test_the_library_syncs_its_own() -> None:
    store = Memory()
    assert sync_ontologies(store, packages=["@_linked/core"]).written == ("@_linked/core",)
    assert store.sent[0]["graph"] == "https://linked.cm/pkg/core/graph/ontology"
    assert linked_core.NAMESPACE in store.sent[0]["content"]["text"]


def test_without_the_extra(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    real = builtins.__import__

    def missing(name: str, *rest: Any) -> Any:
        if name == "pyoxigraph":
            raise ImportError(name)
        return real(name, *rest)

    store = Memory()
    with ontologies([BIRDS], tmp_path):
        monkeypatch.setattr(builtins, "__import__", missing)
        with pytest.raises(DatasetError, match=r"pip install 'linked-core\[ontologies\]'"):
            sync_ontologies(store)
    assert not store.sent


def test_without_a_store_nothing_is_written(tmp_path: Path) -> None:
    with ontologies([BIRDS], tmp_path), routing():
        assert sync_ontologies_routed() == RoutedSyncResult()


def test_wrong_options(tmp_path: Path) -> None:
    store = Memory()
    with ontologies([], tmp_path):
        with pytest.raises(QueryError, match="a list of names"):
            sync_ontologies(store, packages="acme")
        with pytest.raises(QueryError, match="orphans is"):
            sync_ontologies(store, orphans="owned")  # type: ignore[arg-type]
        with pytest.raises(ShapeError, match="no ontologies are registered"):
            sync_ontologies(store, orphans="all")
        with (
            shape_catalog(ShapeCatalog.from_([])),
            pytest.raises(ShapeError, match="outside shape_catalog"),
        ):
            sync_ontologies(store)
    assert not store.sent
