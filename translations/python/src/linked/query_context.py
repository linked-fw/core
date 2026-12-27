"""Nodes known by name where a query runs, such as the current user."""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, NoReturn, TypeVar, overload

from ._values import brief, node_id
from .errors import QueryError
from .nodes import Node

if TYPE_CHECKING:
    from .shape import Shape

    ShapeT = TypeVar("ShapeT", bound=Shape)

_nodes: ContextVar[Mapping[str, Node]] = ContextVar("linked_context")


@dataclass(frozen=True, slots=True)
class Context:
    """A node by name. Use it wherever a node goes: `p.knows.equals(get_query_context("user"))`."""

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


@overload
def get_query_context(name: str) -> Context: ...
@overload
def get_query_context(name: str, shape: type[ShapeT]) -> type[ShapeT]: ...
def get_query_context(name: str, shape: type[Shape] | None = None) -> Any:
    """The node known as `name` where the query runs. With a shape, to read its properties:
    `get_query_context("user", Person).name`; it must be set by then."""
    context = Context(name)
    if shape is None:
        return context
    from ._context_properties import ContextProperties

    return ContextProperties(context, shape)


def set_query_context(name: str, node: Node | Shape | None) -> None:
    """Says which node a name stands for, for this thread or task. `None` forgets it.

    A server uses threads again for other requests: use `use_query_context()` there.
    """
    nodes = {key: value for key, value in _nodes.get({}).items() if key != name}
    if node is not None:
        nodes[name] = _known(node)
    _nodes.set(nodes)


def _known(node: Node | Shape) -> Node:
    iri = node_id(node)
    if iri is None:
        raise QueryError(f"a context stands for a node, got {brief(node)}")
    return Node(iri)


@contextmanager
def use_query_context(**nodes: Node | Shape | None) -> Iterator[None]:
    """Says which nodes names stand for within a block: `with use_query_context(user=me): ...`.

    Other threads and tasks do not see them, and what was set before comes back.
    """
    known = {**_nodes.get({}), **nodes}
    before = _nodes.set({name: _known(node) for name, node in known.items() if node is not None})
    try:
        yield
    finally:
        _nodes.reset(before)
