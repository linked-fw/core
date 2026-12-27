"""Literals of datatypes that Python has no value for."""

from __future__ import annotations

from typing import Final

from .errors import QueryError
from .nodes import Node


class TypedLiteral:
    """A literal as its text and its datatype: `TypedLiteral("A-1", field.code)`.

    For datatypes that neither Python nor an extension has a value for. The text is written as it
    is given. Two are equal when their text and their datatype are.
    """

    __slots__ = ("datatype", "text")

    text: Final[str]
    datatype: Final[Node]

    def __init__(self, text: str, datatype: Node | str) -> None:
        if not isinstance(text, str):
            raise QueryError(f"a typed literal has a text, got {text!r}")
        if not isinstance(datatype, Node):
            if not isinstance(datatype, str) or not datatype:
                raise QueryError(f"a typed literal needs the IRI of its datatype, got {datatype!r}")
            datatype = Node(datatype)
        self.text = text
        self.datatype = datatype

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, TypedLiteral):
            return NotImplemented
        return (self.text, self.datatype) == (other.text, other.datatype)

    def __hash__(self) -> int:
        return hash((self.text, self.datatype))

    def __str__(self) -> str:
        return self.text

    def __repr__(self) -> str:
        return f"TypedLiteral({self.text!r}, {self.datatype.id!r})"
