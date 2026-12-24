"""Writes the declared shapes to a store as whole graphs (section 32)."""

from __future__ import annotations

import hashlib
import re
import warnings
from collections.abc import Generator, Iterable, Mapping, Sequence
from contextlib import contextmanager
from dataclasses import dataclass, field
from typing import Literal, TypeAlias

from . import registry
from ._json import utf16
from ._shape_data import single_owner_shapes
from ._turtle import package_to_turtle, single_owner_turtle
from .dataset import Dataset, name_of
from .errors import GraphQueryError, QueryError, ShapeError
from .graph_targets import DEFAULT, PACKAGE, get_graph_targets, is_shared
from .named_graphs import GraphWrite, ShapesGraph, turtle
from .nodes import Node
from .ontologies import shacl
from .shape import Shape
from .storage import LinkedStorage, execute
from .sync import delete_from_default_graph, refuse_catalog, stored_hashes, sync_shapes

#: What a record says the shapes of a package come from. Core's build writes such a file.
_SOURCE = "data/shapes.ttl"
_OF_A_PACKAGE = re.compile(r"/pkg/[^/]+/graph/shapes\Z")


@dataclass(frozen=True, slots=True)
class AppShapes:
    """The graph of an app itself. It has the shapes that say that an owned node (`contains`) has
    one owner: they depend on all packages of the app together."""

    graph: Node | str
    #: The name of the app's package, for the record of the graph.
    package: str | None = None


@dataclass(frozen=True, slots=True)
class ShapeGraphsResult:
    """What a sync of shape graphs did in one store."""

    #: The packages whose shapes were written, and those that the store had already.
    written: tuple[str, ...] = ()
    skipped: tuple[str, ...] = ()
    #: The packages that are not there anymore, whose shapes were deleted.
    pruned: tuple[str, ...] = ()
    #: How many shapes were deleted from the default graph, since the graphs have them now.
    cleaned: int = 0
    #: What happened to the graph of `AppShapes`.
    app_graph: Literal["written", "skipped"] | None = None
    #: How many shapes were written one by one, to the default graph.
    default_graph: int | None = None
    #: `"package"`, `"default"` or the IRI of the graph for all.
    target: str = PACKAGE
    #: The store has no queries of whole graphs, so the shapes went to the default graph.
    fallback: bool = False


def sync_shape_graphs(
    dataset: Dataset | None = None,
    *,
    packages: Iterable[str] | None = None,
    app_shapes: AppShapes | None = None,
    force: bool = False,
    orphans: Literal["none", "all"] = "none",
) -> ShapeGraphsResult:
    """Writes the declared shapes to one store, those of each package as a graph of their own.

    A graph is replaced as a whole, and only when its shapes changed. That works through a data
    server. Import the modules with your shapes first.

    - `dataset` is the store; without it, the one `LinkedStorage` has for `ShapesGraph`. To write
      to every store of the program use `sync_shape_graphs_routed()`.
    - `packages` writes only these. When one graph has the shapes of all packages, it writes that
      graph with only these in it.
    - `app_shapes` names the graph for the shapes that belong to no package.
    - `force` also writes what did not change.
    - `orphans="all"` deletes the graphs of packages that are not declared. That is only right in a
      program that imports all shapes that the store should have.

    `set_graph_targets()` chooses other graphs.
    """
    refuse_catalog()
    run = _Run(dataset, _chosen(packages), app_shapes, force, orphans, {})
    return run.run()


# --- one store ------------------------------------------------------------------------------

_Records: TypeAlias = dict[str, ShapesGraph]


@dataclass(slots=True)
class _Run:
    dataset: Dataset | None
    #: The packages to write; `None` for all.
    only: frozenset[str] | None
    app_shapes: AppShapes | None
    force: bool
    orphans: str
    #: The shapes of each package in Turtle, which the runs for several stores share.
    texts: dict[str, str]
    wrote: bool = field(default=False, init=False)

    def __post_init__(self) -> None:
        if self.orphans not in ("none", "all"):
            raise QueryError(f"orphans is 'none' or 'all', got {self.orphans!r}")
        declared = map(registry.is_built_in, registry.declared())
        if self.orphans == "all" and all(declared):
            raise ShapeError(
                "no shapes are declared, so this would delete the shapes of every package; import "
                "the modules that have them first"
            )

    def run(self) -> ShapeGraphsResult:
        target = get_graph_targets().shape_graph
        if target == DEFAULT:
            self._tell_other_graphs(target)
            return self._to_default_graph(target, fallback=False)
        if self.dataset is not None and not _has_graphs(self.dataset):
            return self._to_default_graph(target, fallback=True)
        try:
            return self._shared(target) if is_shared(target) else self._by_package()
        except GraphQueryError as error:
            # A store refuses all of these queries or none.
            if self.wrote or error.code != "unsupported-query-kind":
                raise
            return self._to_default_graph(target, fallback=True)

    def _to_default_graph(self, target: str, *, fallback: bool) -> ShapeGraphsResult:
        try:
            written = sync_shapes(self.dataset, force=self.force)
        except Exception as error:
            if fallback:
                error.add_note(
                    "the store has no queries of whole graphs, so the shapes were to be written "
                    "one by one to the default graph"
                )
            raise
        return ShapeGraphsResult(default_graph=len(written), target=target, fallback=fallback)

    # A graph for each package

    def _by_package(self) -> ShapeGraphsResult:
        records = read_records(self.dataset)
        _tell(PACKAGE, _shared_graphs(records))
        done: dict[bool, list[str]] = {True: [], False: []}
        names = self._names()
        for name in names:
            record = {"package": name, "sources": _SOURCE}
            wrote = self._write(records, str(ShapesGraph.iri_for(name)), self._text(name), record)
            done[wrote].append(name)
        app = None
        if self.app_shapes is not None:
            package = self.app_shapes.package
            record = {} if package is None else {"package": package}
            graph = str(self.app_shapes.graph)
            app = self._write(records, graph, _app_text(), record)
        cleaned = self._clean(names)
        pruned = tuple(self._prune(records)) if self.orphans == "all" else ()
        return ShapeGraphsResult(
            written=_sorted(done[True]),
            skipped=_sorted(done[False]),
            cleaned=cleaned,
            pruned=pruned,
            app_graph=None if app is None else "written" if app else "skipped",
        )

    def _names(self) -> list[str]:
        return [name for name in declared_packages() if self.only is None or name in self.only]

    def _text(self, package: str) -> str:
        if package not in self.texts:
            text = package_to_turtle(package)
            assert text is not None
            self.texts[package] = text
        return self.texts[package]

    def _write(self, records: _Records, graph: str, text: str, record: dict[str, str]) -> bool:
        hash = graph_hash(text)
        stored = records.get(graph)
        if stored is not None:
            if stored.content_hash == hash and not self.force:
                return False
            record.pop("package", None)  # stays as it is
            query = ShapesGraph.update(**record).for_(graph)
            execute(query.replace_content(turtle(text), content_hash=hash), self.dataset)
        else:
            created = ShapesGraph.create(id=graph, **record)
            execute(created.with_content(turtle(text), content_hash=hash), self.dataset)
        self.wrote = True
        return True

    def _clean(self, packages: list[str]) -> int:
        """Deletes from the default graph the shapes that now have a graph."""
        shapes = [shape.__shape__ for name in packages for shape in registry.shapes_of(name)]
        found = _sorted(stored_hashes(shapes, self.dataset))
        for iri in found:
            delete_from_default_graph(iri, self.dataset)
        return len(found)

    def _prune(self, records: _Records) -> Iterable[str]:
        if self.only is not None:
            return
        declared = declared_packages()
        for graph in _sorted(records):
            package = records[graph].package
            app = self.app_shapes is not None and graph == str(self.app_shapes.graph)
            if package and package not in declared and _is_of_package(records, graph) and not app:
                execute(ShapesGraph.delete(graph), self.dataset)
                yield package

    # One graph for all packages

    def _shared(self, graph: str) -> ShapeGraphsResult:
        records = read_records(self.dataset)
        names = _sorted(self._names())
        texts = [self._text(name) for name in names]
        app_text = _app_text()
        self._tell_other_graphs(graph, records)

        hashes = [f"{name} {graph_hash(text)}" for name, text in zip(names, texts, strict=True)]
        parts = "\n".join(hashes) + f"\n\n{graph_hash(app_text)}"
        hash = _sha256(f"linked-shape-graph-shared/1\n{parts}")
        stored = records.get(graph)
        app = self.app_shapes is not None
        if stored is not None and stored.content_hash == hash and not self.force:
            return ShapeGraphsResult(
                skipped=names, app_graph="skipped" if app else None, target=graph
            )
        record = {"sources": [f"{name}/{_SOURCE}" for name in names], "package_hashes": hashes}
        self._write_shared(graph, record, "\n".join([*texts, app_text]), hash, stored is not None)
        before = set() if stored is None else {_package_in(line) for line in stored.package_hashes}
        return ShapeGraphsResult(
            written=names,
            pruned=_sorted(before - {*names, ""}),
            app_graph="written" if app else None,
            target=graph,
        )

    def _write_shared(
        self, graph: str, record: dict[str, list[str]], text: str, hash: str, exists: bool
    ) -> None:
        def send(query: GraphWrite) -> None:
            execute(query, self.dataset)
            self.wrote = True

        create = ShapesGraph.create(id=graph, **record).with_content(
            turtle(text), content_hash=hash
        )
        replace = (
            ShapesGraph.update(**record)
            .for_(graph)
            .replace_content(turtle(text), content_hash=hash)
        )
        if exists:
            return send(replace)
        try:
            send(create)
        except GraphQueryError as error:
            if error.code != "graph-exists":
                raise
            try:
                send(replace)
            except GraphQueryError as error:
                if error.code != "graph-not-registered":
                    raise
                # It has data but no record, so nothing says whose: it is made anew.
                send(ShapesGraph.delete(graph))
                send(create)

    def _tell_other_graphs(self, target: str, records: _Records | None = None) -> None:
        """A warning for what a sync with another target left. It stays: a sync never moves it."""
        if records is None:
            try:
                records = read_records(self.dataset)
            except (
                Exception
            ):  # without graphs there is nothing to tell; the sync says what is wrong
                return
        found = [f"the shapes of one package in <{graph}>" for graph in _package_graphs(records)]
        found += _shared_graphs(records, target)
        found += [
            f"the shapes of an app in <{graph}>"
            for graph in _sorted(records)
            if graph != target
            and not _OF_A_PACKAGE.search(graph)
            and not records[graph].package_hashes
        ]
        if target != DEFAULT:
            shapes = [s.__shape__ for name in declared_packages() for s in registry.shapes_of(name)]
            if count := len(stored_hashes(shapes, self.dataset)):
                found.append(f"{count} shapes in the default graph")
        _tell(target, found)


def read_records(dataset: Dataset | None) -> _Records:
    """The records of all graphs of shapes in a store."""
    query = ShapesGraph.select(
        lambda graph: [graph.package, graph.content_hash, graph.package_hashes]
    )
    return {str(row.id): row for row in query._read(execute(query, dataset) or [])}


def _package_graphs(records: _Records) -> list[str]:
    return [graph for graph in _sorted(records) if _is_of_package(records, graph)]


def _is_of_package(records: _Records, graph: str) -> bool:
    return bool(_OF_A_PACKAGE.search(graph)) and not records[graph].package_hashes


def _shared_graphs(records: _Records, target: str | None = None) -> list[str]:
    return [
        f"the shapes of several packages in <{graph}>"
        for graph in _sorted(records)
        if graph != target and records[graph].package_hashes
    ]


def _tell(target: str, found: list[str]) -> None:
    if found:
        warnings.warn(
            f"shapes are synced to the target {target!r}, and the store also has "
            f"{'; '.join(found)}. A sync leaves those as they are: delete them when no program "
            "reads them",
            stacklevel=4,
        )


def declared_packages() -> tuple[str, ...]:
    """The packages with shapes, in the order of their first shape."""
    shapes = filter(registry.is_in_package, registry.declared())
    return tuple(dict.fromkeys(str(shape.__shape__.package) for shape in shapes))


def _chosen(packages: Iterable[str] | None) -> frozenset[str] | None:
    if packages is None:
        return None
    if isinstance(packages, str):
        raise QueryError(f"packages is a list of names: [{packages!r}]")
    chosen = frozenset(packages)
    if unknown := chosen - {*declared_packages()}:
        raise QueryError(
            f"no shapes are declared for the package {min(unknown)!r}; import the modules that "
            "have them"
        )
    return chosen


def _app_text() -> str:
    # Of the built-in shapes some own nodes too, so there is always something.
    shapes = [shape for name in declared_packages() for shape in registry.shapes_of(name)]
    return single_owner_turtle(shapes) or ""


def _package_in(line: str) -> str:
    return line.partition(" ")[0]


def graph_hash(text: str) -> str:
    return _sha256(f"linked-shape-graph/1\n{text}")


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def _sorted(texts: Iterable[str]) -> tuple[str, ...]:
    return tuple(sorted(texts, key=utf16))


def _has_graphs(dataset: Dataset) -> bool:
    return type(dataset).graph_query is not Dataset.graph_query


# --- every store ----------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class RoutedGraph:
    """The graph of a package in a store that does not get the shapes of that package anymore."""

    dataset: Dataset
    package: str
    graph: str


@dataclass(frozen=True, slots=True)
class RoutedSyncResult:
    """What a sync did in the stores of the program."""

    targets: tuple[tuple[Dataset, ShapeGraphsResult], ...] = ()
    #: Deleted from the default store.
    pruned: tuple[RoutedGraph, ...] = ()
    #: Still there in another store, where another program may use them.
    leftovers: tuple[RoutedGraph, ...] = ()


class RoutedSyncError(ExceptionGroup[Exception]):
    """Some stores failed. Each error has a note that names the store; `result` is what was done
    in the others."""

    result: RoutedSyncResult

    def __new__(cls, errors: list[Exception], result: RoutedSyncResult) -> RoutedSyncError:
        self = super().__new__(cls, "shapes were not synced to every store", errors)
        self.result = result
        return self

    def __init__(self, errors: list[Exception], result: RoutedSyncResult) -> None:
        super().__init__("shapes were not synced to every store", errors)

    def derive(self, errors: Sequence[Exception], /) -> RoutedSyncError:  # type: ignore[override]
        return RoutedSyncError(list(errors), self.result)


def sync_shape_graphs_routed(
    *,
    packages: Iterable[str] | None = None,
    app_shapes: AppShapes | None = None,
    force: bool = False,
    orphans: Literal["none", "all"] = "none",
    prune: bool = True,
) -> RoutedSyncResult:
    """Writes the declared shapes to every store of the program, as `sync_shape_graphs()` does
    for one.

    A store gets the packages with a shape that `LinkedStorage` sends to it. The store of
    `NodeShape` gets them all. Without a default dataset nothing is written.

    When a store fails the others are still done, and a `RoutedSyncError` says which failed.
    `prune=False` leaves the graph of a package in the default store when its shapes are in another
    store now.
    """
    refuse_catalog()
    only = _chosen(packages)
    goes = graph_sync_targets()
    names = declared_packages()
    texts: dict[str, str] = {}
    done: list[tuple[Dataset, ShapeGraphsResult]] = []
    failed: dict[Dataset, Exception] = {}
    for dataset in goes.datasets:
        members = frozenset(name for name in names if dataset in goes.shapes[name])
        gets_app = dataset in goes.app_shapes
        if not members and not gets_app:
            continue
        chosen = members if len(members) < len(names) else None
        if only is not None:
            chosen = members & only
        app = app_shapes if gets_app else None
        with _noting(dataset, failed):
            run = _Run(dataset, chosen, app, force, orphans, texts)
            done.append((dataset, run.run()))

    moved: list[RoutedGraph] = []
    if prune and get_graph_targets().shape_graph == PACKAGE:
        for dataset in goes.datasets:
            if dataset not in failed and _has_graphs(dataset):
                with _noting(dataset, failed):
                    moved += _moved(dataset, goes, only)
    default = LinkedStorage.get_default_dataset()
    result = RoutedSyncResult(
        tuple(done),
        tuple(graph for graph in moved if graph.dataset is default),
        tuple(graph for graph in moved if graph.dataset is not default),
    )
    if result.leftovers:
        left = "; ".join(f"<{one.graph}> in {name_of(one.dataset)}" for one in result.leftovers)
        warnings.warn(
            f"these shapes are in another store now, and a sync only cleans the default one: "
            f"{left}. Delete them there when no other program reads them",
            stacklevel=2,
        )
    if failed:
        raise RoutedSyncError(list(failed.values()), result)
    return result


@contextmanager
def _noting(dataset: Dataset, failed: dict[Dataset, Exception]) -> Generator[None]:
    try:
        yield
    except Exception as error:
        error.add_note(f"while syncing shapes to {dataset!r}")
        failed[dataset] = error


def _moved(
    dataset: Dataset, goes: GraphSyncTargets, only: frozenset[str] | None
) -> Iterable[RoutedGraph]:
    """The graphs here of packages that go elsewhere. Those in the default store are deleted."""
    try:
        records = read_records(dataset)
    except GraphQueryError as error:
        if error.code == "unsupported-query-kind":
            return
        raise
    for graph in _package_graphs(records):
        package = records[graph].package
        if (
            package is None
            or package not in goes.shapes
            or (only is not None and package not in only)
        ):
            continue
        if graph != str(ShapesGraph.iri_for(package)) or dataset in goes.shapes[package]:
            continue
        if dataset is LinkedStorage.get_default_dataset():
            execute(ShapesGraph.delete(graph), dataset)
        yield RoutedGraph(dataset, package, graph)


@dataclass(frozen=True, slots=True)
class GraphSyncTargets:
    """Which stores get what."""

    datasets: tuple[Dataset, ...] = ()
    shapes: Mapping[str, tuple[Dataset, ...]] = field(default_factory=dict)
    app_shapes: tuple[Dataset, ...] = ()


def graph_sync_targets() -> GraphSyncTargets:
    """The stores that `sync_shape_graphs_routed()` writes the shapes of each package to."""
    default = LinkedStorage.get_default_dataset()
    if default is None:
        return GraphSyncTargets(shapes=dict.fromkeys(declared_packages(), ()))
    datasets = LinkedStorage.get_datasets()

    def of(shapes: Iterable[type[Shape]]) -> set[Dataset]:
        return {LinkedStorage.get_dataset_for_shape_class(shape) or default for shape in shapes}

    def in_order(found: set[Dataset]) -> tuple[Dataset, ...]:
        return tuple(dataset for dataset in datasets if dataset in found)

    declared = tuple(registry.declared())
    describing = {str(shacl.NodeShape), str(shacl.PropertyShape)}
    described = of(shape for shape in declared if registry.target_of(shape) in describing)
    owning = [shape for shape in declared if any(single_owner_shapes(shape.__shape__))]
    owners = [shape for shape in declared if any(issubclass(shape, owner) for owner in owning)]
    return GraphSyncTargets(
        datasets,
        {name: in_order(of(registry.shapes_of(name)) | described) for name in declared_packages()},
        in_order(of(owners) | described),
    )
