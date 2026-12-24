"""Reading the properties of a node that is known by name."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from . import _model as m
from .errors import QueryError
from .expressions import ListExpr, NodeExpr, path_of
from .query_context import Context
from .relations import Relation

if TYPE_CHECKING:
    from .shape import Shape


class ContextProperties:
    """The properties of a context: `get_query_context("user", Person).name`."""

    __slots__ = ("_context", "_shape")

    def __init__(self, context: Context, shape: type[Shape]) -> None:
        self._context = context
        self._shape = shape

    def __repr__(self) -> str:
        return f"get_query_context({self._context.name!r}, {self._shape.__name__})"

    def __getattr__(self, name: str) -> Any:
        if name.startswith("__"):
            raise AttributeError(name)
        return _read(self._context, Relation(m.Path(self._shape.__iri__)), name, repr(self))


class _ContextNode(NodeExpr):
    """What a single relation of a context leads to: a node, with its own properties."""

    __slots__ = ("_context", "_relation", "_text")

    def __init__(self, context: Context, relation: Relation, label: str, text: str) -> None:
        super().__init__(m.ContextRef(context.name, label))
        self._context, self._relation, self._text = context, relation, text

    def __getattr__(self, name: str) -> Any:
        if name.startswith("__"):
            raise AttributeError(name)
        return _read(self._context, self._relation, name, self._text)


def _read(context: Context, relation: Relation, name: str, text: str) -> Any:
    what = f"{text}.{name}"
    value: Any = getattr(relation, name)
    read = None if callable(value) else path_of(value)
    if read is None or read.last is None:
        raise QueryError(
            f"{what} is no property; for the node itself use get_query_context({context.name!r})"
        )
    if context.node is None:
        raise QueryError(
            f"nothing is set for the context {context.name!r}, and {what} needs its node when the "
            "query is written; set it with use_query_context() or set_query_context()"
        )
    # The wire has room for one label only.
    label = read.last.label
    if isinstance(value, Relation) and read.is_single:
        return _ContextNode(context, value, label, what)
    if isinstance(value, (Relation, ListExpr)):
        raise QueryError(
            f"{what} is several values, which a query cannot read of a context; start the query "
            f"at that node, with .for_(get_query_context({context.name!r}))"
        )
    kind: Any = type(value)
    return kind(m.ContextRef(context.name, label))
