"""Nodes known by name where a query runs, such as the current user."""

from __future__ import annotations

from collections.abc import Mapping
from contextvars import ContextVar
from dataclasses import dataclass
from typing import TYPE_CHECKING, TypeVar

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

    `context("user")[Person.name]` is a property of that node.
    """

    name: str

    @property
    def node(self) -> Node | None:
        """The node set for this name in the current context, if any."""
        return _nodes.get({}).get(self.name)

    def __getitem__(self, path: ExprT) -> ExprT:
        from .expressions import path_of

        last = path_of(path).last
        if last is None:
            raise QueryError(f"context({self.name!r})[...] takes a property, such as Person.name")
        # The wire has room for one label only.
        return type(path)(m.ContextRef(self.name, last.label))


def context(name: str) -> Context:
    """The node known as `name` where the query runs."""
    return Context(name)


def set_context(name: str, node: Node | None) -> None:
    """Says which node a name stands for, for this thread or task. `None` forgets it."""
    nodes = {key: value for key, value in _nodes.get({}).items() if key != name}
    if node is not None:
        nodes[name] = node
    _nodes.set(nodes)
