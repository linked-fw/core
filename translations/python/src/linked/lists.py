"""`rdf:List`s built by hand. For a list property use `Ordered`."""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from ._values import listed
from .metamodel import List
from .nodes import Node
from .ontologies import rdf


def rdf_list(items: Iterable[Any], *, base: str | None = None) -> List | Node:
    """A linked list to write as the value of a property.

    With `base` the cells get the ids `<base>.0`, `<base>.1` and so on. No items is `rdf:nil`.
    """
    cells: List | Node = rdf.nil
    for index, item in reversed(list(enumerate(listed(items)))):
        cells = List(id=None if base is None else f"{base}.{index}", first=item, rest=cells)
    return cells
