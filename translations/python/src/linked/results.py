"""What queries give when they run."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, TypeAlias

from .nodes import Node

#: What one node, or one group, is read as when the fields have names: a dict with those names.
#: That of a node has its `"id"` as well.
Row: TypeAlias = "dict[str, Any]"


@dataclass(frozen=True, slots=True)
class DeleteResult:
    """What a delete did."""

    deleted: tuple[Node, ...]
    count: int
    #: Nodes that the store could not delete.
    failed: tuple[Node, ...] = ()


@dataclass(frozen=True, slots=True)
class Changed:
    """What `change()` added to a relation and took from it. It repeats what was asked for: what the
    relation holds now is only known by reading it."""

    added: tuple[Any, ...]
    removed: tuple[Any, ...]


@dataclass(frozen=True, slots=True)
class GraphResult:
    """What a query of a whole graph did. `changed` is false when it was so already."""

    graph: Node
    changed: bool


@dataclass(frozen=True, slots=True)
class LiteralTerm:
    """A literal as a triple has it: its text, not a Python value."""

    value: str
    datatype: Node
    language: str | None = None


@dataclass(frozen=True, slots=True)
class Triple:
    """A triple as the store has it. A `graph` of `None` is the default graph."""

    subject: Node
    predicate: Node
    object: Node | LiteralTerm
    graph: Node | None = None
