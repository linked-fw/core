"""Writing: create, update, upsert and delete."""

from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, replace
from enum import Enum
from typing import TYPE_CHECKING, Any, Final, Generic, Literal, Self, TypeAlias, TypeVar, cast

from . import _model as m
from ._answers import check_nodes, read_deleted, read_written
from ._data import is_many, read_data
from ._values import brief, described, listed, node_id
from .errors import LinkedError, QueryError, ValidationError
from .expressions import Predicate, called
from .nodes import Node, expand_target
from .query import AnswerT_co, Transactional
from .query_context import Context
from .relations import Relation
from .results import DeleteResult
from .select import ShapeT_co, condition_at

if TYPE_CHECKING:
    from .select import Target
    from .shape import Shape

ShapeT = TypeVar("ShapeT", bound="Shape")


class _Unset(Enum):
    UNSET = "UNSET"

    def __repr__(self) -> str:
        return "UNSET"


Unset: TypeAlias = Literal[_Unset.UNSET]

#: Clears a property without the check that it is required. `None` clears it with that check.
UNSET: Final = _Unset.UNSET


@dataclass(frozen=True, slots=True)
class Change:
    """Values to add to a relation and nodes to take from it."""

    add: Any = None
    remove: Any = None

    def __post_init__(self) -> None:
        if self.add is None and self.remove is None:
            raise QueryError("change() needs something to add or to remove")
        for name in ("add", "remove"):
            values = getattr(self, name)
            if is_many(values):
                object.__setattr__(self, name, listed(values))


def change(
    *,
    add: Iterable[Shape | Node | Context] | Shape | Node | Context | None = None,
    remove: Iterable[Shape | Node | Context] | Shape | Node | Context | None = None,
) -> Change:
    """Adds to and removes from what a relation has, instead of replacing it:
    `Person.update(friends=change(add=[jinx]))`."""
    return Change(add, remove)


def _checked(
    data: Shape, node: m.Scope | None = None, *, complete: bool
) -> tuple[m.NodeData, LinkedError | None]:
    """The values, or what is wrong with them."""
    try:
        return read_data(data, node, complete=complete), None
    except (QueryError, ValidationError) as error:
        return m.NodeData(None, None, ()), error.with_traceback(None)


class Create(Transactional[ShapeT_co], Generic[ShapeT_co]):
    """Creates a node. The result is that node, with its new IRI."""

    __slots__ = ()
    _model: m.CreateQuery
    _kind = "create"

    def _read(self, answer: Any) -> Any:
        check_nodes(self._model, answer)
        return read_written(self._model.data, self._model.shape, answer)

    @classmethod
    def _of(cls, data: ShapeT) -> Create[ShapeT]:
        shape = type(data).__iri__
        values, flaw = _checked(data, complete=True)
        return Create(m.CreateQuery(shape, values, flaw=flaw))

    def with_id(self, node: Node | Shape | str) -> Self:
        """The IRI of the new node; without one the store makes it."""
        return self._with(data=replace(self._model.data, id=node_id(node) or str(node)))


class _ToOneNode(Transactional[AnswerT_co], Generic[AnswerT_co, ShapeT_co]):
    __slots__ = ()
    _model: m.UpdateQuery
    _kind = "update"

    def _read(self, answer: Any) -> Any:
        check_nodes(self._model, answer)
        return read_written(self._model.data, self._model.shape, answer)

    @classmethod
    def _of(cls, data: Shape, node: m.Scope | None = None) -> Self:
        """Computed values are read of `node`."""
        if data.id is not None:
            raise QueryError("the id of a node cannot change; say which node with .for_(...)")
        shape = type(data).__iri__
        values, flaw = _checked(data, node, complete=False)
        return cls(m.UpdateQuery(shape, values, upsert=issubclass(cls, Upsert), flaw=flaw))

    @classmethod
    def _with_values(cls, shape: Any, computed: Sequence[Any], values: Mapping[str, Any]) -> Self:
        """The values by name, or as a function that gives all of them."""
        if not computed:
            return cls._of(shape(**values))
        function, *more = computed
        if values or more:
            raise QueryError(
                f"{cls.__name__.lower()}() takes values by name, or one function that gives all of "
                "them"
            )
        return cls._of(*values_of(shape, function))

    def for_(self, node: Target) -> Self:
        """The node to write to."""
        self._refuse_second_target("for_")
        return self._with(target=target(node))

    def _refuse_second_target(self, method: str) -> None:
        if isinstance(self._model.target, m.Where):
            raise QueryError(
                f"{method}() would drop the condition of where(); name the "
                "node in the condition: .where(lambda p: p.equals(node).and_(...))"
            )
        if self._model.target is not None:
            raise QueryError(
                f"{method}() would replace the nodes that were asked for before; say once which "
                "nodes to write to"
            )


class Update(_ToOneNode["ShapeT_co | None", ShapeT_co], Generic[ShapeT_co]):
    """Changes the given properties of nodes, and leaves the others as they are.

    Say which nodes with `.for_()`, `.where()` or `.for_all()`. The result is the node of `.for_()`;
    for the others, which can be any number of nodes, it is `None`.
    """

    __slots__ = ()

    def _read(self, answer: Any) -> Any:
        if isinstance(self._model.target, (m.Where, m.Everything)) and isinstance(answer, dict):
            return None  # which nodes it was is not told
        return super()._read(answer)

    def where(self, condition: Callable[[type[ShapeT_co]], Predicate]) -> Self:
        """Every node that meets the condition. Conditions add up, as with `.and_()`."""
        return self._with(target=_narrowed(self._model.target, condition, self._model.shape))

    def for_all(self) -> Self:
        """Every node of the shape."""
        self._refuse_second_target("for_all")
        return self._with(target=m.Everything())


class Upsert(_ToOneNode[ShapeT_co, ShapeT_co], Generic[ShapeT_co]):
    """Changes a node, or creates it when it does not exist. Say which with `.for_()`."""

    __slots__ = ()


def values_of(
    shape: type[ShapeT], function: Callable[[type[ShapeT]], Mapping[str, Any]]
) -> tuple[ShapeT, m.Scope]:
    """The new values a function computes from the node, `lambda p: {"age": p.age.plus(1)}`, and
    that node."""
    if not callable(function):
        raise QueryError(
            "values are given by name, update(name='Moa'), or as a function when computed: "
            f"update(lambda p: {{'age': p.age.plus(1)}}); got {brief(function)}"
        )
    scope = m.Scope()
    node: Any = Relation(m.Path(shape.__iri__, scope=scope))
    values = called(function, node)
    if not isinstance(values, Mapping):
        raise QueryError(
            f"the function gives a dict of new values by property, got {brief(values)}"
        )
    return shape(**values), scope


class Delete(Transactional[DeleteResult], Generic[ShapeT_co]):
    """Deletes nodes, with what they own."""

    __slots__ = ()
    _model: m.DeleteQuery
    _kind = "delete"

    def _read(self, answer: Any) -> DeleteResult:
        return read_deleted(self._model, answer)

    @classmethod
    def _nodes(cls, shape: str | None, nodes: Target | Iterable[Target]) -> Delete[Any]:
        one = isinstance(nodes, (Node, Context, str)) or described(nodes)
        targets = (nodes,) if one else listed(cast("Iterable[Target]", nodes))
        flaw = None if targets else QueryError("delete() needs at least one node")
        named = tuple(by_name(cast("Target", node)) for node in targets)
        return cls(m.DeleteQuery(shape, named, flaw=flaw))

    @classmethod
    def _where(cls, shape: str, condition: object) -> Delete[Any]:
        return cls(m.DeleteQuery(shape, m.Where(condition_at(shape, condition))))

    def where(self, condition: Callable[[type[ShapeT_co]], Predicate]) -> Self:
        """Only the nodes that also meet this condition, beside that of `delete_where()`."""
        return self._with(target=_narrowed(self._model.target, condition, self._model.shape or ""))

    @classmethod
    def _all(cls, shape: str) -> Delete[Any]:
        return cls(m.DeleteQuery(shape, m.Everything()))


def _narrowed(target: object, condition: object, shape: str) -> m.Where:
    if not isinstance(target, (m.Where, m.Everything, type(None))):
        raise QueryError(
            "nodes that are named cannot be filtered too; name them in the condition: "
            ".where(lambda p: p.equals(node).and_(...))"
        )
    added = condition_at(shape, condition)
    return m.Where(m.both(target.condition, added) if isinstance(target, m.Where) else added)


def by_name(node: Target) -> m.NodeRef | m.ContextRef:
    """A node to write to. A context stays a name."""
    if isinstance(node, Context):
        return m.ContextRef(node.name)
    if (iri := node_id(node)) is not None:
        return m.NodeRef(iri)
    if isinstance(node, str) and node:
        return m.NodeRef(expand_target(node))
    raise QueryError(
        f"a node is needed: a term, an IRI or get_query_context(...); got {brief(node)}"
    )


def target(node: Target) -> m.NodeRef | m.ContextRef:
    """As `by_name`, but a context that has a node is that node."""
    if isinstance(node, Context) and node.node:
        return m.NodeRef(node.node.id)
    return by_name(node)
