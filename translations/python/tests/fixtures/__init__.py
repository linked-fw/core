"""The shapes the contract's cases are about."""

from typing import Any, TypeVar

from linked import Node, Shape
from linked._model import Path
from linked.relations import Relation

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
    """The node of a query on this shape, whichever query it is: what is made of the parameter of a
    function belongs to one query only."""
    found: Any = Relation(Path(shape.__iri__))
    return found  # type: ignore[no-any-return]
