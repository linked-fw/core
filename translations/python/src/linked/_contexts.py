"""Puts the nodes of the caller in a query for a store that does not know them."""

from __future__ import annotations

from dataclasses import fields, is_dataclass, replace
from typing import Any

from . import _model as m
from .errors import QueryError, UnresolvedContextError, refuses_deep
from .query_context import Context


@refuses_deep
def with_nodes(model: Any) -> Any:
    """The same query with the node each context stands for now."""
    if isinstance(model, m.ContextRef):
        if model.path is not None:
            raise QueryError(
                f"this query reads {str(model.path)!r} of the query context {model.name!r}, which "
                "a data server cannot do: its contexts are its own; read the value first, and use "
                "it in the query"
            )
        node = Context(model.name).node
        if node is None:
            raise UnresolvedContextError(model.name)
        return m.NodeRef(node.id)
    if isinstance(model, tuple):
        parts = tuple(map(with_nodes, model))
        return model if all(new is old for new, old in zip(parts, model, strict=True)) else parts
    if type(model).__module__ != m.__name__ or not is_dataclass(model):
        return model
    query: Any = model
    changed = {}
    for field in fields(query):
        old = getattr(query, field.name)
        new = with_nodes(old)
        if new is not old:
            changed[field.name] = new
    return replace(query, **changed) if changed else query
