"""Nodes known by name where a query runs, such as the current user."""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, NoReturn, TypeVar

from . import _model as m
from .errors import QueryError
from .nodes import Node

if TYPE_CHECKING:
    from .expressions import Expr

    ExprT = TypeVar("ExprT", bound=Expr)

_nodes: ContextVar[Mapping[str, Node]] = ContextVar("linked_context")


@dataclass(frozen=True, slots=True)
class Context:
    """A node by name. Use it wherever a node goes: `Person.best_friend == context("user")`.

    `context("user")[Person.name]` is a property of that node, which must be set by then.
    """

    name: str

    @property
    def node(self) -> Node | None:
        """The node set for this name in the current context, if any."""
        return _nodes.get({}).get(self.name)

    def __bool__(self) -> NoReturn:
        raise QueryError("a context has no truth value; `.node` is None while nothing is set")

    def __str__(self) -> NoReturn:
        raise QueryError(
            f"{self!r} is known when the query runs, so it cannot become part of a Python string"
        )

    def __getitem__(self, path: ExprT) -> ExprT:
        return self._read(path)  # type: ignore[no-any-return]

    def _read(self, path: Any) -> Any:
        from .expressions import ListExpr, NodeExpr, path_of
        from .relations import Relation

        read = path_of(path)
        if read.last is None:
            raise QueryError(f"context({self.name!r})[...] takes a property, such as Person.name")
        what = f"context({self.name!r})[{read.in_python()}]"
        if getattr(path, "_filter", None) is not None:
            raise QueryError(f"{what} would leave out the .where()")
        if self.node is None:
            raise QueryError(
                f"nothing is set for the context {self.name!r}, and {what} needs its node when the "
                "query is written; set it with use_context() or set_context()"
            )
        # The wire has room for one label only.
        property_ = m.ContextRef(self.name, read.last.label)
        if isinstance(path, Relation) and read.is_single:
            return NodeExpr(property_)
        if isinstance(path, (Relation, ListExpr)):
            raise QueryError(
                f"{what} is several values, which a query cannot read of a context; "
                f"start the query at that node, with .for_id(context({self.name!r}))"
            )
        return type(path)(property_)


def context(name: str) -> Context:
    """The node known as `name` where the query runs."""
    return Context(name)


def set_context(name: str, node: Node | None) -> None:
    """Says which node a name stands for, for this thread or task. `None` forgets it.

    A server uses threads again for other requests: use `use_context()` there.
    """
    nodes = {key: value for key, value in _nodes.get({}).items() if key != name}
    if node is not None:
        nodes[name] = node
    _nodes.set(nodes)


@contextmanager
def use_context(**nodes: Node | None) -> Iterator[None]:
    """Says which nodes names stand for within a `with` block: `with use_context(user=me): ...`.

    Other threads and tasks do not see them, and what was set before comes back.
    """
    known = {**_nodes.get({}), **nodes}
    before = _nodes.set({name: node for name, node in known.items() if node is not None})
    try:
        yield
    finally:
        _nodes.reset(before)
