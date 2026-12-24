"""The shapes the contract's cases are about."""

from typing import TypeVar

from linked import Node, Shape
from linked.expressions import NodeExpr

ShapeT = TypeVar("ShapeT", bound=Shape)


class Terms:
    """The terms of a namespace that the tests make up. An application writes an ontology module."""

    def __init__(self, namespace: str) -> None:
        self._namespace = namespace

    def __getattr__(self, name: str) -> Node:
        if name.startswith("__"):
            raise AttributeError(name)
        return Node(self._namespace + name)

    def __getitem__(self, name: str) -> Node:
        return Node(self._namespace + name)


entity = Terms("linked://tmp/entities/")
data = Terms("https://data.example.org/")


def node(shape: type[ShapeT]) -> type[ShapeT]:
    """The node that the functions of a query get, to look at what is made of it."""
    seen: list[type[ShapeT]] = []

    def fields(p: type[ShapeT]) -> NodeExpr:
        seen.append(p)
        return p.id

    shape.select(fields)
    return seen[0]
