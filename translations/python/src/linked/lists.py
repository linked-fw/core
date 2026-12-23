"""`rdf:List` as a shape, for lists built by hand. For a list property use `Ordered`."""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from .nodes import Node, rdf
from .properties import One, prop
from .registry import CORE_PACKAGE
from .shape import Shape


class List(Shape, package=CORE_PACKAGE, target_class=rdf.List):
    """One cell of a linked list."""

    first: One[Any] = prop(rdf.first)
    rest: One[List] = prop(rdf.rest, owned=True)


def rdf_list(items: Iterable[Any], *, base: str | None = None) -> List | Node:
    """A linked list to write as the value of a property.

    With `base` the cells get the ids `<base>.0`, `<base>.1` and so on. No items is `rdf:nil`.
    """
    cells: List | Node = rdf.nil
    for index, item in reversed(list(enumerate(items))):
        cells = List(id=None if base is None else f"{base}.{index}", first=item, rest=cells)
    return cells
