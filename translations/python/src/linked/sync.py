"""Writes the declared shapes to a store (section 24)."""

from __future__ import annotations

import inspect
from collections.abc import Callable, Generator, Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, Literal, TypeAlias, TypeVar

from . import _model as m
from . import registry
from ._hash import hash_of
from ._shape_data import info_of, shape_data, single_owner_shapes
from .errors import QueryError, ShapeError
from .metadata import ShapeInfo
from .metamodel import NodeShape
from .mutations import Create, Delete
from .nodes import Node
from .ontologies import graphs
from .query import Dataset, Query
from .select import Select
from .shape import Shape

#: What a store answers to a select: rows with an `id`, and the fields that were asked for.
Rows: TypeAlias = "Iterable[Mapping[str, Any]] | None"
#: Which stored shapes to delete because no class declares them.
Orphans: TypeAlias = Literal["none", "owned_namespaces", "all"]

ResultT = TypeVar("ResultT")

# The work is written once, as generators that yield a query and get the answer. Below and in
# `aio.py` is what sends them.
Steps: TypeAlias = Generator[Query[Any], Any, ResultT]


@dataclass(frozen=True, slots=True)
class SyncTask:
    """One shape to write or delete. Nothing happens before `run()`."""

    #: The IRI of the shape.
    shape: str
    action: Literal["write", "delete"]
    _dataset: Dataset[Any] = field(repr=False)
    _steps: Callable[[], Steps[None]] = field(repr=False)

    def run(self) -> None:
        """Does it. What the store raises comes through."""
        send_all(self._steps(), self._dataset)


def sync_shapes(
    dataset: Dataset[Any], *, force: bool = False, orphans: Orphans = "none"
) -> list[str]:
    """Writes every declared shape that the store does not have, or has differently.

    Gives the IRIs of what was written and deleted. When some shapes fail the others are still
    done, and an `ExceptionGroup` says which failed. Import the modules with your shapes first.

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
    dataset: Dataset[Any], *, force: bool = False, orphans: Orphans = "none"
) -> list[SyncTask]:
    """What `sync_shapes()` would do, as tasks to run one by one: to show progress, or to look
    first. It reads from the store and writes nothing."""
    plan = send_all(planning(force=force, orphans=orphans), dataset)
    return [SyncTask(step.shape, step.action, dataset, step.steps) for step in plan]


def sync_shape(
    shape: type[Shape] | str | Node, dataset: Dataset[Any], *, force: bool = False
) -> bool:
    """Writes one shape, given as its class or IRI, unless the store has it as it is. Says
    whether it was written."""
    return send_all(syncing(shape, force=force), dataset)


def send_all(steps: Steps[ResultT], dataset: Dataset[Any]) -> ResultT:
    answer = None
    while True:
        try:
            query = steps.send(answer)
        except StopIteration as end:
            result: ResultT = end.value
            return result
        answer = query.run(dataset)
        if inspect.isawaitable(answer):
            if inspect.iscoroutine(answer):
                answer.close()
            raise QueryError("this dataset is asynchronous; use the same function of linked.aio")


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


@dataclass(frozen=True, slots=True)
class Planned:
    shape: str
    action: Literal["write", "delete"]
    steps: Callable[[], Steps[None]]


def syncing(shape: type[Shape] | str | Node, *, force: bool) -> Steps[bool]:
    """Refuses at once what cannot be synced, then gives the steps."""
    if isinstance(shape, (str, Node)):
        shape = registry.shape_by_iri(shape)
    info = info_of(shape)
    if info.package == registry.CORE_PACKAGE:
        raise ShapeError(f"{info.name} is a shape of core, which only sync_shapes() writes")
    _refuse_taken(info, lambda iri: registry.find_shape(iri) is not None)
    return _syncing(info, force)


def _syncing(info: ShapeInfo, force: bool) -> Steps[bool]:
    if not force:
        stored = yield from _stored_hashes([info])
        if stored.get(info.id) == _hash(info):
            return False
    yield from _write(info)
    return True


def planning(*, force: bool, orphans: Orphans) -> Steps[list[Planned]]:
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

    stored = {} if force else (yield from _stored_hashes(declared))
    plan = [
        Planned(info.id, "write", lambda info=info: _write(info))  # type: ignore[misc]
        for info in declared
        if force or stored.get(info.id) != _hash(info)
    ]
    if orphans == "none":
        return plan
    known |= {str(shape.id) for info in declared for shape in single_owner_shapes(info)}
    owned = {_namespace(shape.__shape__.id) for shape in classes if not registry.is_built_in(shape)}
    rows: Rows = yield NodeShape.select().from_(graphs.default)
    for row in rows or ():
        iri = row["id"]
        if iri not in known and (orphans == "all" or _namespace(iri) in owned):
            plan.append(Planned(iri, "delete", lambda iri=iri: _delete(iri)))  # type: ignore[misc]
    return plan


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


def _stored_hashes(shapes: list[ShapeInfo]) -> Steps[dict[str, str]]:
    if not shapes:
        return {}
    query: Select[Any, Any] = NodeShape.select(lambda shape: shape.shape_hash).for_all(
        Node(s.id) for s in shapes
    )
    rows: Rows = yield query.from_(graphs.default)
    return {
        row["id"]: row["shapeHash"] for row in rows or () if isinstance(row.get("shapeHash"), str)
    }


def _write(info: ShapeInfo) -> Steps[None]:
    data = shape_data(info)
    hash_property = NodeShape.__shape__.find("shapeHash")
    assert hash_property is not None
    hashed = (*data.values, (hash_property, m.Constant(hash_of(info.id, data))))
    yield _deleting(info.id, keep_incoming=True)
    yield Create(m.CreateQuery(NodeShape.__iri__, m.NodeData(None, info.id, hashed)))


def _delete(iri: str) -> Steps[None]:
    yield _deleting(iri, keep_incoming=False)


def _deleting(iri: str, *, keep_incoming: bool) -> Delete[Any]:
    return Delete(m.DeleteQuery(NodeShape.__iri__, (m.NodeRef(iri),), keep_incoming))
