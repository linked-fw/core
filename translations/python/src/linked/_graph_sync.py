"""What the syncs of shapes and of ontologies share: writing whole graphs, one store after the
other (sections 31 and 32)."""

from __future__ import annotations

import hashlib
from collections.abc import Callable, Generator, Iterable, Mapping, Sequence
from contextlib import contextmanager
from dataclasses import dataclass, field
from typing import Any, Generic, TypeAlias, TypeVar

from . import registry
from ._calls import warn
from ._identity import ByIdentity
from ._json import utf16
from ._shape_data import single_owner_shapes
from .dataset import Dataset, name_of
from .errors import GraphQueryError, QueryError
from .graph_targets import OF_A_PACKAGE
from .named_graphs import Content, NamedGraph, OntologyGraph, ShapesGraph
from .ontologies import owl, rdf, rdfs, shacl
from .ontology import get_registered_ontologies
from .query import Query
from .shape import Shape
from .storage import LinkedStorage, execute

#: The class of the records: `ShapesGraph` or `OntologyGraph`.
Kind: TypeAlias = type[ShapesGraph] | type[OntologyGraph]
Records: TypeAlias = Mapping[str, ShapesGraph | OntologyGraph]
ResultT = TypeVar("ResultT")


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def in_order(texts: Iterable[str]) -> tuple[str, ...]:
    """Without repeats, as JavaScript sorts them."""
    return tuple(sorted(set(texts), key=utf16))


def names_only(packages: Iterable[str]) -> frozenset[str]:
    if isinstance(packages, str):
        raise QueryError(f"packages is a list of names: [{packages!r}]")
    return frozenset(packages)


def has_graphs(dataset: Dataset) -> bool:
    return type(dataset).graph_query is not Dataset.graph_query


# --- the records of the graphs --------------------------------------------------------------


def read_records(kind: Kind, dataset: Dataset | None) -> Records:
    """The records of all graphs of a kind in a store."""
    query: Any = kind.select(
        lambda graph: [graph.package, graph.content_hash, graph.package_hashes]
    )
    return {str(row.id): row for row in query._read(execute(query, dataset) or [])}


def package_graphs(records: Records) -> list[str]:
    return [graph for graph in in_order(records) if is_of_package(records, graph)]


def is_of_package(records: Records, graph: str) -> bool:
    return bool(OF_A_PACKAGE.search(graph)) and not records[graph].package_hashes


def shared_graphs(records: Records, target: str | None = None) -> list[str]:
    return [g for g in in_order(records) if g != target and records[g].package_hashes]


def package_in(line: str) -> str:
    """The package of a line of `package_hashes`."""
    return line.partition(" ")[0]


# --- writing one graph ----------------------------------------------------------------------


def put_graph(
    send: Callable[[Query[Any]], Any],
    kind: Kind,
    graph: str,
    content: Content,
    content_hash: str,
    *,
    exists: bool,
    fixed: Mapping[str, Any] | None = None,
    fields: Mapping[str, Any],
    dropped_as: type[NamedGraph],
) -> None:
    """Writes a graph that the sync owns, also when it is there without the store having said so.
    `fixed` is set on its record when it is made, `fields` each time."""
    create = kind.create(id=graph, **(fixed or {}), **fields).with_content(
        content, content_hash=content_hash
    )
    replace = kind.update(**fields).for_(graph).replace_content(content, content_hash=content_hash)
    if exists:
        send(replace)
        return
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
            send(dropped_as.delete(graph))
            send(create)


# --- every store ----------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class RoutedGraph:
    """The graph of a package in a store that it does not go to anymore."""

    dataset: Dataset
    package: str
    graph: str


@dataclass(frozen=True, slots=True)
class RoutedSyncResult(Generic[ResultT]):
    """What a sync did in the stores of the program."""

    targets: tuple[tuple[Dataset, ResultT], ...] = ()
    #: Deleted from the default store.
    pruned: tuple[RoutedGraph, ...] = ()
    #: Still there in another store, where another program may use them.
    leftovers: tuple[RoutedGraph, ...] = ()


class RoutedSyncError(ExceptionGroup[Exception]):
    """Some stores failed. Each error has a note that names the store; `result` is what was done
    in the others."""

    result: RoutedSyncResult[Any]

    def __new__(
        cls, message: str, errors: Sequence[Exception], result: RoutedSyncResult[Any]
    ) -> RoutedSyncError:
        self = super().__new__(cls, message, errors)
        self.result = result
        return self

    def __init__(
        self, message: str, errors: Sequence[Exception], result: RoutedSyncResult[Any]
    ) -> None:
        super().__init__(message, errors)

    def derive(self, errors: Sequence[Exception], /) -> RoutedSyncError:  # type: ignore[override]
        return RoutedSyncError(self.message, errors, self.result)


def sync_routed(
    what: str,
    kind: Kind,
    datasets: Iterable[Dataset],
    goes: Mapping[str, tuple[Dataset, ...]],
    sync: Callable[[Dataset], ResultT | None],
    *,
    clean: Iterable[str],
) -> RoutedSyncResult[ResultT]:
    """Runs a sync in each store; it gives `None` for one that gets nothing. After that the graphs
    of the packages in `clean` are looked for in the stores that `goes` does not name."""
    done: list[tuple[Dataset, ResultT]] = []
    failed: ByIdentity[Dataset, Exception] = ByIdentity()
    for dataset in datasets:
        with _noting(what, dataset, failed):
            result = sync(dataset)
            if result is not None:
                done.append((dataset, result))

    moved: list[RoutedGraph] = []
    clean = frozenset(clean)
    for dataset in datasets if clean else ():
        if dataset not in failed and has_graphs(dataset):
            with _noting(what, dataset, failed):
                moved += _moved(kind, dataset, goes, clean)
    default = LinkedStorage.get_default_dataset()
    everywhere = RoutedSyncResult(
        tuple(done),
        tuple(graph for graph in moved if graph.dataset is default),
        tuple(graph for graph in moved if graph.dataset is not default),
    )
    if everywhere.leftovers:
        left = "; ".join(f"<{one.graph}> in {name_of(one.dataset)}" for one in everywhere.leftovers)
        warn(
            f"these {what} are in another store now, and a sync only cleans the default one: "
            f"{left}. Delete them there when no other program reads them"
        )
    if failed:
        message = f"{what} were not synced to every store"
        raise RoutedSyncError(message, list(failed.values()), everywhere)
    return everywhere


@contextmanager
def _noting(what: str, dataset: Dataset, failed: ByIdentity[Dataset, Exception]) -> Generator[None]:
    try:
        yield
    except Exception as error:
        error.add_note(f"while syncing {what} to {dataset!r}")
        failed[dataset] = error


def _moved(
    kind: Kind, dataset: Dataset, goes: Mapping[str, tuple[Dataset, ...]], clean: frozenset[str]
) -> Iterable[RoutedGraph]:
    """The graphs here of packages that go elsewhere. Those in the default store are deleted."""
    try:
        records = read_records(kind, dataset)
    except GraphQueryError as error:
        if error.code == "unsupported-query-kind":
            return
        raise
    for graph in package_graphs(records):
        package = records[graph].package
        if package is None or package not in clean or graph != str(kind.iri_for(package)):
            continue
        if is_in(dataset, goes.get(package, ())):
            continue
        if dataset is LinkedStorage.get_default_dataset():
            execute(kind.delete(graph), dataset)
        yield RoutedGraph(dataset, package, graph)


def is_in(dataset: Dataset, datasets: Iterable[Dataset]) -> bool:
    return any(dataset is one for one in datasets)


@dataclass(frozen=True, slots=True)
class GraphSyncTargets:
    """Which stores get what, by package."""

    datasets: tuple[Dataset, ...] = ()
    shapes: Mapping[str, tuple[Dataset, ...]] = field(default_factory=dict)
    ontologies: Mapping[str, tuple[Dataset, ...]] = field(default_factory=dict)
    app_shapes: tuple[Dataset, ...] = ()


#: The classes that describe a shape, and those that describe a term.
_OF_SHAPES = {shacl.NodeShape.id, shacl.PropertyShape.id}
_OF_TERMS = {
    term.id
    for term in (
        rdfs.Class,
        owl.ns("Class"),
        owl.ns("Restriction"),
        rdf.Property,
        owl.ObjectProperty,
        owl.DatatypeProperty,
        owl.ns("AnnotationProperty"),
    )
}


def graph_sync_targets() -> GraphSyncTargets:
    """The stores that the routed syncs write the graphs of each package to."""
    datasets = LinkedStorage.get_datasets()
    default = LinkedStorage.get_default_dataset()
    if default is None:
        return GraphSyncTargets(datasets)

    def of(shapes: Iterable[type[Shape]]) -> list[Dataset]:
        return [LinkedStorage.get_dataset_for_shape_class(shape) or default for shape in shapes]

    def in_turn(found: list[Dataset]) -> tuple[Dataset, ...]:
        return tuple(dataset for dataset in datasets if is_in(dataset, found))

    declared = [(shape, registry.target_of(shape) or "") for shape in registry.declared()]
    own = {package.name: of(registry.shapes_of(package.name)) for package in registry.packages()}
    shapes_go = of(shape for shape, target in declared if target in _OF_SHAPES)
    terms_go = of(shape for shape, target in declared if target in _OF_TERMS) or [default]

    ontologies: dict[str, list[Dataset]] = {}
    for one in get_registered_ontologies():
        if one.files:
            using = of(shape for shape, target in declared if target.startswith(one.namespace))
            found = ontologies.setdefault(
                one.package_name, own.get(one.package_name, []) + terms_go
            )
            ontologies[one.package_name] = found + using

    owning = [shape for shape, _ in declared if any(single_owner_shapes(shape.__shape__))]
    owners = [shape for shape, _ in declared if any(issubclass(shape, owner) for owner in owning)]
    return GraphSyncTargets(
        datasets,
        {name: in_turn(found + shapes_go) for name, found in own.items()},
        {name: in_turn(found) for name, found in ontologies.items()},
        in_turn(of(owners) + shapes_go),
    )
