"""Writing: create, update, upsert and delete."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, replace
from enum import Enum
from typing import TYPE_CHECKING, Any, Final, Literal, Self, TypeAlias

from . import _model as m
from ._data import is_many, read_data
from ._values import listed
from .errors import QueryError
from .expressions import Predicate, condition_model
from .nodes import Node, expand_target
from .query import Transactional
from .query_context import Context

if TYPE_CHECKING:
    from .select import Target
    from .shape import Shape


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
    remove: Iterable[Node | Context] | Node | Context | None = None,
) -> Change:
    """Adds to and removes from what a relation has, instead of replacing it:
    `Person.update(friends=change(add=[Node(...)]))`."""
    return Change(add, remove)


class Create(Transactional):
    """Creates a node."""

    __slots__ = ()
    _model: m.CreateQuery

    @classmethod
    def _of(cls, data: Shape) -> Create:
        shape = type(data).__iri__
        return cls(m.CreateQuery(shape, read_data(data, complete=True)))

    def with_id(self, node: Node | str) -> Self:
        """The IRI of the new node; without one the store makes it."""
        return self._with(data=replace(self._model.data, id=str(node)))


class _ToOneNode(Transactional):
    __slots__ = ()
    _model: m.UpdateQuery

    @classmethod
    def _of(cls, data: Shape) -> Self:
        if data.id is not None:
            raise QueryError("the id of a node cannot change; say which node with .for_id(...)")
        shape = type(data).__iri__
        values = read_data(data, complete=False)
        return cls(m.UpdateQuery(shape, values, upsert=issubclass(cls, Upsert)))

    def for_id(self, node: Target) -> Self:
        """The node to write to."""
        self._refuse_second_target("for_id")
        return self._with(target=target(node))

    def _refuse_second_target(self, method: str) -> None:
        if isinstance(self._model.target, m.Where):
            raise QueryError(f"{method}() would drop the condition of where(); use one of them")
        if self._model.target is not None:
            raise QueryError(
                f"{method}() would replace the nodes that were asked for before; say once which "
                "nodes to write to"
            )


class Update(_ToOneNode):
    """Changes the given properties of nodes, and leaves the others as they are.

    Say which nodes with `.for_id()`, `.where()` or `.for_all()`.
    """

    __slots__ = ()

    def where(self, condition: Predicate) -> Self:
        """Every node that meets the condition. Conditions add up, as with `&`."""
        return self._with(target=_narrowed(self._model.target, condition, self._model.shape))

    def for_all(self) -> Self:
        """Every node of the shape."""
        self._refuse_second_target("for_all")
        return self._with(target=m.Everything())


class Upsert(_ToOneNode):
    """Changes a node, or creates it when it does not exist. Say which with `.for_id()`."""

    __slots__ = ()


class Delete(Transactional):
    """Deletes nodes, with what they own."""

    __slots__ = ()
    _model: m.DeleteQuery

    @classmethod
    def _nodes(cls, shape: str | None, nodes: tuple[Target, ...]) -> Delete:
        if not nodes:
            raise QueryError("delete() needs at least one node")
        return cls(m.DeleteQuery(shape, tuple(map(by_name, nodes))))

    @classmethod
    def _where(cls, shape: str, condition: Predicate) -> Delete:
        return cls(m.DeleteQuery(shape, m.Where(m.rooted_at(condition_model(condition), shape))))

    def where(self, condition: Predicate) -> Self:
        """Only the nodes that also meet this condition, beside that of `delete_where()`."""
        return self._with(target=_narrowed(self._model.target, condition, self._model.shape or ""))

    @classmethod
    def _all(cls, shape: str) -> Delete:
        return cls(m.DeleteQuery(shape, m.Everything()))


def _narrowed(target: object, condition: Predicate, shape: str) -> m.Where:
    added = m.rooted_at(condition_model(condition), shape)
    if isinstance(target, m.Where):
        return m.Where(m.both(target.condition, added))
    if target is None:
        return m.Where(added)
    if isinstance(target, m.Everything):
        raise QueryError("all nodes are asked for already; use where() without for_all()")
    raise QueryError("nodes named by id cannot be filtered too; use a condition only")


def by_name(node: Target) -> m.NodeRef | m.ContextRef:
    """A node to write to. A context stays a name."""
    if isinstance(node, Context):
        return m.ContextRef(node.name)
    if isinstance(node, Node):
        return m.NodeRef(node.id)
    if isinstance(node, str) and node:
        return m.NodeRef(expand_target(node))
    raise QueryError(f"a node is needed: Node(...), an IRI or context(...); got {node!r}")


def target(node: Target) -> m.NodeRef | m.ContextRef:
    """As `by_name`, but a context that has a node is that node."""
    if isinstance(node, Context) and node.node:
        return m.NodeRef(node.node.id)
    return by_name(node)
