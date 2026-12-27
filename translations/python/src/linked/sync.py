"""Writes the declared shapes to a store (section 24)."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from functools import partial
from typing import Any, Literal, TypeAlias

from . import _model as m
from . import registry
from ._hash import hash_of
from ._shape_data import info_of, shape_data, single_owner_shapes
from .dataset import Dataset
from .errors import DatasetError, LinkedError, QueryError, ShapeError
from .metadata import ShapeInfo
from .metamodel import NodeShape
from .mutations import Create, Delete
from .nodes import Node
from .ontologies import graphs
from .remote import RemoteDatasetError
from .select import Select
from .shape import Shape
from .storage import execute

#: Which stored shapes to delete because no class declares them.
Orphans: TypeAlias = Literal["none", "owned_namespaces", "all"]


@dataclass(frozen=True, slots=True)
class SyncTask:
    """One shape to write or delete. Nothing happens before `run()`."""

    #: The IRI of the shape.
    shape: str
    action: Literal["write", "delete"]
    _run: Callable[[], None] = field(repr=False)

    def run(self) -> None:
        """Does it. What the store raises comes through."""
        self._run()


def sync_shapes(
    dataset: Dataset | None = None, *, force: bool = False, orphans: Orphans = "none"
) -> list[str]:
    """Writes every declared shape that the default graph of a store does not have, or has
    differently. This is for a dataset that reaches the store itself: `sync_shape_graphs()` works
    through a data server too.

    Gives the IRIs of what was written and deleted. When some shapes fail the others are still
    done, and an `ExceptionGroup` says which failed. Import the modules with your shapes first.

    - `dataset` is the store; without it, the dataset `LinkedStorage` has for `NodeShape`. It is no
      `RemoteDataset`: a data server refuses the delete that keeps references to a shape.
    - `force` writes all shapes, also those that did not change.
    - `orphans` deletes stored shapes that no class declares: `"owned_namespaces"` those in the
      namespaces of the declared ones, `"all"` every one. Both are only right in a program that
      imports all shapes that the store should have.
    """
    report = Report()
    for task in plan_sync(dataset, force=force, orphans=orphans):
        with report.on(task.shape):
            task.run()
    return report.done()


def plan_sync(
    dataset: Dataset | None = None, *, force: bool = False, orphans: Orphans = "none"
) -> list[SyncTask]:
    """What `sync_shapes()` would do, as tasks to run one by one: to show progress, or to look
    first. It reads from the store and writes nothing."""
    refuse_catalog()
    if orphans not in ("none", "owned_namespaces", "all"):
        raise QueryError(f"orphans is 'none', 'owned_namespaces' or 'all', got {orphans!r}")
    classes = [shape for shape in registry.shapes() if registry.is_in_package(shape)]
    if orphans == "all" and all(map(registry.is_built_in, classes)):
        raise ShapeError(
            "no shapes are declared, so this would delete every stored shape; import the modules "
            "that have them first"
        )
    declared = [shape.__shape__ for shape in classes]
    known = {info.id for info in declared}
    for info in declared:
        _refuse_taken(info, known.__contains__)

    stored = {} if force else stored_hashes(declared, dataset)
    plan = [
        SyncTask(info.id, "write", partial(_write, info, dataset))
        for info in declared
        if force or stored.get(info.id) != _hash(info)
    ]
    if orphans == "none":
        return plan
    known |= {str(shape.id) for info in declared for shape in single_owner_shapes(info)}
    owned = {_namespace(shape.__shape__.id) for shape in classes if not registry.is_built_in(shape)}
    for row in _rows(NodeShape.select(), dataset):
        iri = str(row.id)
        if iri not in known and (orphans == "all" or _namespace(iri) in owned):
            plan.append(SyncTask(iri, "delete", partial(_delete, iri, dataset)))
    return plan


def sync_shape(
    shape: type[Shape] | str | Node, dataset: Dataset | None = None, *, force: bool = False
) -> bool:
    """Writes one shape, given as its class or IRI, unless the store has it as it is. Says
    whether it was written."""
    refuse_catalog()
    if isinstance(shape, (str, Node)):
        shape = registry.shape_by_iri(shape)
    info = info_of(shape)
    if registry.catalog_of(info.id) is not None:
        raise ShapeError(f"{info.name} is a shape of a catalog; a sync writes declared shapes")
    if info.package == registry.CORE_PACKAGE:
        raise ShapeError(f"{info.name} is a shape of core, which only sync_shapes() writes")
    _refuse_taken(info, lambda iri: registry.find_shape(iri) is not None)
    if not force and stored_hashes([info], dataset).get(info.id) == _hash(info):
        return False
    _write(info, dataset)
    return True


def refuse_catalog() -> None:
    if registry.active_shape_catalog() is not None:
        raise ShapeError("a sync writes the declared shapes; run it outside shape_catalog()")


class Report:
    """What was done, and what failed."""

    def __init__(self) -> None:
        self._done: list[str] = []
        self._errors: list[Exception] = []
        self._shape = ""

    def on(self, shape: str) -> Report:
        self._shape = shape
        return self

    def __enter__(self) -> None: ...

    def __exit__(self, _: object, error: BaseException | None, __: object) -> bool:
        if error is None:
            self._done.append(self._shape)
        elif isinstance(error, Exception):
            error.add_note(f"while syncing the shape <{self._shape}>")
            self._errors.append(error)
            return True
        return False

    def done(self) -> list[str]:
        if self._errors:
            raise ExceptionGroup("some shapes were not synced", self._errors)
        return self._done


# --- what is sent ---------------------------------------------------------------------------


def _refuse_taken(info: ShapeInfo, is_known: Callable[[str], bool]) -> None:
    for generated in single_owner_shapes(info):
        if is_known(str(generated.id)):
            raise ShapeError(
                f"the shape <{generated.id}> has the IRI of a constraint that a sync generates "
                f"for {info.name}; give it another name"
            )


def _namespace(iri: str) -> str:
    return iri[: max(iri.rfind("/"), iri.rfind("#")) + 1] or iri


def _hash(info: ShapeInfo) -> str:
    return hash_of(info.id, shape_data(info))


def stored_hashes(shapes: list[ShapeInfo], dataset: Dataset | None) -> dict[str, str]:
    if not shapes:
        return {}
    stored = NodeShape.select(lambda shape: shape.shape_hash).for_all(Node(s.id) for s in shapes)
    return {str(row.id): row.shape_hash for row in _rows(stored, dataset) if row.shape_hash}


def _rows(query: Select[NodeShape, NodeShape], dataset: Dataset | None) -> list[NodeShape]:
    query = query.from_(graphs.default)
    # A store without any shapes may have no answer at all.
    return query._read(execute(query, dataset) or [])


def _write(info: ShapeInfo, dataset: Dataset | None) -> None:
    # Made and checked before anything is deleted, so that a mistake leaves the stored shape.
    try:
        data = shape_data(info)
        hash_property = NodeShape.__shape__.find("shapeHash")
        assert hash_property is not None
        hashed = (*data.values, (hash_property, m.Constant(hash_of(info.id, data))))
        create = Create[Any](m.CreateQuery(NodeShape.__iri__, m.NodeData(None, info.id, hashed)))
        create.to_json()
    except LinkedError as error:
        raise ShapeError(f"the shape {info.name} <{info.id}> cannot be written: {error}") from error
    delete_from_default_graph(info.id, dataset)
    execute(create, dataset)


def delete_from_default_graph(iri: str, dataset: Dataset | None) -> None:
    """Deletes a stored shape and keeps what refers to it."""
    try:
        execute(_deleting(iri, keep_incoming=True), dataset)
    except RemoteDatasetError as error:
        if error.status != 400:
            raise
        raise DatasetError(
            f"{error.url} did not delete the shape <{iri}> from the default graph: a data server "
            "of @_linked/server refuses `keepIncoming`. Through a server shapes can only be "
            "written as whole graphs, with sync_shape_graphs(); those in the default graph can "
            "only be changed with a dataset that reaches the store itself"
        ) from error


def _delete(iri: str, dataset: Dataset | None) -> None:
    execute(_deleting(iri, keep_incoming=False), dataset)


def _deleting(iri: str, *, keep_incoming: bool) -> Delete[Any]:
    return Delete(m.DeleteQuery(NodeShape.__iri__, (m.NodeRef(iri),), keep_incoming))
