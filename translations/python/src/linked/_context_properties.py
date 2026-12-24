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


def _read(context: Context, relation: Relation, name: str, text: str) -> Any:
    what = f"{text}.{name}"
    value: Any = getattr(relation, name)
    read = None if callable(value) else path_of(value)
    if read is None or read.last is None:
        raise QueryError(
            f"{what} is no property; for the node itself use get_query_context({context.name!r})"
        )
    if isinstance(value, Relation) and read.is_single:
        return NodeExpr(m.ContextRef(context.name, read))
    if isinstance(value, (Relation, ListExpr)):
        raise QueryError(
            f"{what} is several values, which a query cannot read of a context; start the query "
            f"at that node, with .for_(get_query_context({context.name!r}))"
        )
    kind: Any = type(value)
    return kind(m.ContextRef(context.name, read))
