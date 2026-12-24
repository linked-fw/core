"""Writes the declared shapes to a store as whole graphs (section 32)."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Any, Literal

from . import registry
from ._calls import warn
from ._graph_sync import (
    Records,
    RoutedSyncResult,
    graph_sync_targets,
    has_graphs,
    in_order,
    is_in,
    is_of_package,
    names_only,
    package_graphs,
    package_in,
    put_graph,
    read_records,
    sha256,
    shared_graphs,
    sync_routed,
)
from ._turtle import package_to_turtle, single_owner_turtle
from .dataset import Dataset
from .errors import GraphQueryError, QueryError, ShapeError
from .graph_targets import DEFAULT, OF_A_PACKAGE, PACKAGE, get_graph_targets, is_shared
from .named_graphs import ShapesGraph, turtle
from .nodes import Node
from .query import Query
from .storage import execute
from .sync import delete_from_default_graph, refuse_catalog, stored_hashes, sync_shapes

#: What a record says the shapes of a package come from. Core's build writes such a file.
_SOURCE = "data/shapes.ttl"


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
        if self.dataset is not None and not has_graphs(self.dataset):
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
        records = read_records(ShapesGraph, self.dataset)
        _tell(PACKAGE, _shared_ones(records))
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
            written=in_order(done[True]),
            skipped=in_order(done[False]),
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

    def _write(self, records: Records, graph: str, text: str, record: dict[str, str]) -> bool:
        hash = graph_hash(text)
        stored = records.get(graph)
        if stored is not None:
            if stored.content_hash == hash and not self.force:
                return False
            record.pop("package", None)  # stays as it is
            query = ShapesGraph.update(**record).for_(graph)
            self._send(query.replace_content(turtle(text), content_hash=hash))
        else:
            created = ShapesGraph.create(id=graph, **record)
            self._send(created.with_content(turtle(text), content_hash=hash))
        return True

    def _send(self, query: Query[Any]) -> None:
        execute(query, self.dataset)
        self.wrote = True

    def _clean(self, packages: list[str]) -> int:
        """Deletes from the default graph the shapes that now have a graph."""
        shapes = [shape.__shape__ for name in packages for shape in registry.shapes_of(name)]
        found = in_order(stored_hashes(shapes, self.dataset))
        for iri in found:
            delete_from_default_graph(iri, self.dataset)
        return len(found)

    def _prune(self, records: Records) -> Iterable[str]:
        if self.only is not None:
            return
        declared = declared_packages()
        for graph in in_order(records):
            package = records[graph].package
            app = self.app_shapes is not None and graph == str(self.app_shapes.graph)
            if package and package not in declared and is_of_package(records, graph) and not app:
                execute(ShapesGraph.delete(graph), self.dataset)
                yield package

    # One graph for all packages

    def _shared(self, graph: str) -> ShapeGraphsResult:
        records = read_records(ShapesGraph, self.dataset)
        names = in_order(self._names())
        texts = [self._text(name) for name in names]
        app_text = _app_text()
        self._tell_other_graphs(graph, records)

        hashes = [f"{name} {graph_hash(text)}" for name, text in zip(names, texts, strict=True)]
        parts = "\n".join(hashes) + f"\n\n{graph_hash(app_text)}"
        hash = sha256(f"linked-shape-graph-shared/1\n{parts}")
        stored = records.get(graph)
        app = self.app_shapes is not None
        if stored is not None and stored.content_hash == hash and not self.force:
            return ShapeGraphsResult(
                skipped=names, app_graph="skipped" if app else None, target=graph
            )
        record = {"sources": [f"{name}/{_SOURCE}" for name in names], "package_hashes": hashes}
        put_graph(
            self._send,
            ShapesGraph,
            graph,
            turtle("\n".join([*texts, app_text])),
            hash,
            exists=stored is not None,
            fields=record,
            dropped_as=ShapesGraph,
        )
        before = set() if stored is None else {package_in(line) for line in stored.package_hashes}
        return ShapeGraphsResult(
            written=names,
            pruned=in_order(before - {*names, ""}),
            app_graph="written" if app else None,
            target=graph,
        )

    def _tell_other_graphs(self, target: str, records: Records | None = None) -> None:
        """A warning for what a sync with another target left. It stays: a sync never moves it."""
        if records is None:
            try:
                records = read_records(ShapesGraph, self.dataset)
            except (
                Exception
            ):  # without graphs there is nothing to tell; the sync says what is wrong
                return
        found = [f"the shapes of one package in <{graph}>" for graph in package_graphs(records)]
        found += _shared_ones(records, target)
        found += [
            f"the shapes of an app in <{graph}>"
            for graph in in_order(records)
            if graph != target
            and not OF_A_PACKAGE.search(graph)
            and not records[graph].package_hashes
        ]
        if target != DEFAULT:
            shapes = [s.__shape__ for name in declared_packages() for s in registry.shapes_of(name)]
            if count := len(stored_hashes(shapes, self.dataset)):
                found.append(f"{count} shapes in the default graph")
        _tell(target, found)


def _tell(target: str, found: list[str]) -> None:
    if found:
        warn(
            f"shapes are synced to the target {target!r}, and the store also has "
            f"{'; '.join(found)}. A sync leaves those as they are: delete them when no program "
            "reads them"
        )


def _shared_ones(records: Records, target: str | None = None) -> list[str]:
    return [f"the shapes of several packages in <{one}>" for one in shared_graphs(records, target)]


def declared_packages() -> tuple[str, ...]:
    return tuple(package.name for package in registry.packages())


def _chosen(packages: Iterable[str] | None) -> frozenset[str] | None:
    if packages is None:
        return None
    chosen = names_only(packages)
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


def graph_hash(text: str) -> str:
    return sha256(f"linked-shape-graph/1\n{text}")


# --- every store ----------------------------------------------------------------------------


def sync_shape_graphs_routed(
    *,
    packages: Iterable[str] | None = None,
    app_shapes: AppShapes | None = None,
    force: bool = False,
    orphans: Literal["none", "all"] = "none",
    prune: bool = True,
) -> RoutedSyncResult[ShapeGraphsResult]:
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

    def sync(dataset: Dataset) -> ShapeGraphsResult | None:
        members = frozenset(name for name in names if is_in(dataset, goes.shapes.get(name, ())))
        gets_app = is_in(dataset, goes.app_shapes)
        if not members and not gets_app:
            return None
        chosen = members if len(members) < len(names) else None
        if only is not None:
            chosen = members & only
        app = app_shapes if gets_app else None
        return _Run(dataset, chosen, app, force, orphans, texts).run()

    is_by_package = get_graph_targets().shape_graph == PACKAGE
    clean = (names if only is None else only) if prune and is_by_package else ()
    return sync_routed("shapes", ShapesGraph, goes.datasets, goes.shapes, sync, clean=clean)
