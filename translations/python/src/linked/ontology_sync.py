"""Writes the registered ontologies to a store as whole graphs (section 31)."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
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
    names_only,
    package_graphs,
    package_in,
    put_graph,
    read_records,
    sha256,
    shared_graphs,
    sync_routed,
)
from ._inference import try_inference
from ._turtle_reader import n_triples
from .dataset import Dataset, name_of
from .errors import DatasetError, GraphQueryError, QueryError, ShapeError
from .graph_targets import DEFAULT, PACKAGE, get_graph_targets, is_shared
from .metamodel import OntologySync
from .named_graphs import NamedGraph, OntologyGraph, ntriples
from .ontology import get_registered_ontologies
from .query import Query
from .storage import execute
from .sync import refuse_catalog

#: Where core's own sync keeps its hash when it writes the ontologies to the default graph.
_IN_DEFAULT_GRAPH = "https://linked.cm/pkg/core/ontology-sync/default-graph"


@dataclass(frozen=True, slots=True)
class OntologiesResult:
    """What a sync of ontologies did in one store."""

    #: The packages whose ontologies were written.
    written: tuple[str, ...] = ()
    #: Those that the store had already, and those with a file that cannot be read.
    skipped: tuple[str, ...] = ()
    #: The packages that are not registered anymore, whose ontologies were deleted.
    pruned: tuple[str, ...] = ()
    #: `"package"` or the IRI of the graph for all.
    target: str = PACKAGE


def sync_ontologies(
    dataset: Dataset | None = None,
    *,
    packages: Iterable[str] | None = None,
    force: bool = False,
    orphans: Literal["none", "all"] = "none",
) -> OntologiesResult:
    """Writes the registered ontologies to one store, those of each package as a graph of their
    own. A store needs them to find the nodes of a subclass.

    A graph is replaced as a whole, and only when a file changed. That works through a data
    server. Import the packages with your ontologies first. A package with a file that is missing
    or no Turtle is skipped, with a warning.

    - `dataset` is the store; without it, the one `LinkedStorage` has for `OntologyGraph`. To
      write to every store of the program use `sync_ontologies_routed()`.
    - `packages` writes only these. When one graph has the ontologies of all packages it always
      gets them all, and this only limits what the result tells.
    - `force` also writes what did not change.
    - `orphans="all"` deletes the graphs of packages that are not registered. That is only right in
      a program that imports all packages with ontologies that the store should have.

    `set_graph_targets()` chooses other graphs. Needs `pip install 'linked-core[ontologies]'`.
    """
    refuse_catalog()
    options = _Options(None if packages is None else names_only(packages), force, orphans)
    return _Run(dataset, options, _read_files()).run()


def sync_ontologies_routed(
    *,
    packages: Iterable[str] | None = None,
    force: bool = False,
    orphans: Literal["none", "all"] = "none",
    prune: bool = True,
) -> RoutedSyncResult[OntologiesResult]:
    """Writes the registered ontologies to every store of the program, as `sync_ontologies()` does
    for one.

    The ontologies of a package go to the stores of its shapes and of the shapes with a target
    class in one of its namespaces, and to the default store. Without a default dataset nothing is
    written.

    When a store fails the others are still done, and a `RoutedSyncError` says which failed.
    `prune=False` leaves the graph of a package in the default store when it goes only to another
    store now.
    """
    refuse_catalog()
    only = None if packages is None else names_only(packages)
    options = _Options(only, force, orphans)
    files = _read_files()
    targets = graph_sync_targets()
    goes = targets.ontologies

    def sync(dataset: Dataset) -> OntologiesResult | None:
        here = {name: found for name, found in files.items() if is_in(dataset, goes.get(name, ()))}
        return _Run(dataset, options, here).run() if here else None

    is_by_package = get_graph_targets().ontology_graph == PACKAGE
    clean = (files if only is None else only & files.keys()) if prune and is_by_package else ()
    return sync_routed("ontologies", OntologyGraph, targets.datasets, goes, sync, clean=clean)


# --- the files ------------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class _Files:
    """The files with the ontologies of a package."""

    texts: tuple[str, ...]
    #: What the messages call them.
    names: tuple[str, ...]
    #: What the record of the graph calls them.
    sources: tuple[str, ...]

    @property
    def hash(self) -> str:
        return sha256("linked-ontology-sync/2\n" + "\n".join(self.texts))


#: By package; `None` for one with a file that cannot be read.
_AllFiles = Mapping[str, _Files | None]


def _read_files() -> _AllFiles:
    found: dict[str, _Files | None] = {}
    for registration in get_registered_ontologies():
        package = registration.package_name
        if not registration.files or (package in found and found[package] is None):
            continue
        before = found.get(package) or _Files((), (), ())
        try:
            texts = registration.load()
        except (OSError, UnicodeDecodeError) as error:
            _tell_unreadable(package, error)
            found[package] = None
            continue
        found[package] = _Files(
            before.texts + texts,
            before.names + tuple(map(str, registration.files)),
            tuple(dict.fromkeys(before.sources + registration.sources)),
        )
    for package, files in found.items():
        if files is not None:
            try:
                n_triples(files.texts, files.names)
            except SyntaxError as error:
                _tell_unreadable(package, error)
                found[package] = None
    return found


def _tell_unreadable(package: str, error: Exception) -> None:
    warn(f"the ontologies of {package} are not synced, as a file cannot be read: {error}")


# --- one store ------------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class _Options:
    only: frozenset[str] | None
    force: bool
    orphans: str

    def __post_init__(self) -> None:
        if self.orphans not in ("none", "all"):
            raise QueryError(f"orphans is 'none' or 'all', got {self.orphans!r}")
        names = {one.package_name for one in get_registered_ontologies()}
        if self.orphans == "all" and names <= {registry.CORE_PACKAGE}:
            raise ShapeError(
                "no ontologies are registered, so this would delete those of every package; "
                "import the packages that have them first"
            )


@dataclass(frozen=True, slots=True)
class _Run:
    dataset: Dataset | None
    options: _Options
    files: _AllFiles

    def run(self) -> OntologiesResult:
        target = get_graph_targets().ontology_graph
        if target == DEFAULT:
            raise DatasetError(
                "ontology_graph is 'default', and no query replaces the ontologies in the default "
                "graph; use 'package' or the IRI of one graph for all, or sync them on the server"
            )
        if self.dataset is not None and not has_graphs(self.dataset):
            raise self._without_graphs()
        records = read_records(OntologyGraph, self.dataset)
        query = OntologySync.select(lambda sync: sync.ontology_hash)
        rows = query._read(execute(query, self.dataset) or [])
        in_default_graph = any(row.id == _IN_DEFAULT_GRAPH for row in rows)
        if is_shared(target):
            self._tell_other_graphs(target, records, in_default_graph, package_graphs(records))
            return self._shared(target, records)
        self._tell_other_graphs(target, records, in_default_graph, [])
        return self._by_package(records)

    def _by_package(self, records: Records) -> OntologiesResult:
        written, skipped = [], []
        to_write = []
        for name in in_order(self._reported(self.files)):
            files, graph = self.files[name], str(OntologyGraph.iri_for(name))
            stored = records.get(graph)
            if files is None or (
                stored is not None and stored.content_hash == files.hash and not self.options.force
            ):
                skipped.append(name)
            else:
                to_write.append((name, graph, files, stored is not None))
        if to_write:
            self._try_inference()
        for name, graph, files, exists in to_write:
            put_graph(
                self._send,
                OntologyGraph,
                graph,
                ntriples(n_triples(files.texts, files.names)),
                files.hash,
                exists=exists,
                fixed={"package": name},
                fields={"sources": list(files.sources)},
                dropped_as=NamedGraph,
            )
            written.append(name)
        pruned = self._prune(records) if self.options.orphans == "all" else ()
        return OntologiesResult(tuple(written), tuple(skipped), in_order(pruned))

    def _prune(self, records: Records) -> list[str]:
        if self.options.only is not None:
            return []
        registered = {one.package_name for one in get_registered_ontologies()}
        gone = []
        for graph in in_order(records):
            package = records[graph].package
            if package and package not in registered and not records[graph].package_hashes:
                self._send(OntologyGraph.delete(graph))
                gone.append(package)
        return gone

    def _shared(self, graph: str, records: Records) -> OntologiesResult:
        names = in_order(self.files)
        readable = {name: files for name in names if (files := self.files[name]) is not None}
        reported = in_order(self._reported(names))
        if unreadable := [name for name in names if name not in readable]:
            warn(
                f"<{graph}> is not written: it would lose the ontologies of "
                f"{', '.join(unreadable)}, which cannot be read"
            )
            return OntologiesResult(skipped=reported, target=graph)
        lines = [f"{name} {files.hash}" for name, files in readable.items()]
        hash = sha256("linked-ontology-shared/1\n" + "\n".join(lines))
        stored = records.get(graph)
        if stored is not None and stored.content_hash == hash and not self.options.force:
            return OntologiesResult(skipped=reported, target=graph)
        self._try_inference()
        every = readable.values()
        text = n_triples(
            [text for files in every for text in files.texts],
            [name for files in every for name in files.names],
        )
        put_graph(
            self._send,
            OntologyGraph,
            graph,
            ntriples(text),
            hash,
            exists=stored is not None,
            fields={
                "sources": [
                    f"{n}/{file}" for n, files in readable.items() for file in files.sources
                ],
                "package_hashes": lines,
            },
            dropped_as=NamedGraph,
        )
        before = set() if stored is None else set(map(package_in, stored.package_hashes))
        return OntologiesResult(reported, pruned=in_order(before - {*names, ""}), target=graph)

    def _reported(self, names: Iterable[str]) -> list[str]:
        only = self.options.only
        return [name for name in names if only is None or name in only]

    def _send(self, query: Query[Any]) -> None:
        execute(query, self.dataset)

    def _try_inference(self) -> None:
        try:
            try_inference(self.dataset)
        except GraphQueryError as error:
            raise self._without_graphs() from error

    def _without_graphs(self) -> DatasetError:
        name = "the store" if self.dataset is None else name_of(self.dataset)
        return DatasetError(f"{name} has no queries of whole graphs, so it cannot have ontologies")

    def _tell_other_graphs(
        self, target: str, records: Records, in_default_graph: bool, by_package: list[str]
    ) -> None:
        """A warning for what a sync with another target left. It stays: a sync never moves it."""
        found = [f"the ontologies of one package in <{graph}>" for graph in by_package]
        found += [
            f"the ontologies of several packages in <{graph}>"
            for graph in shared_graphs(records, target)
        ]
        if in_default_graph:
            found.append("ontologies in the default graph")
        if found:
            warn(
                f"ontologies are synced to the target {target!r}, and the store also has "
                f"{'; '.join(found)}. A sync leaves those as they are: delete them when no "
                "program reads them"
            )
