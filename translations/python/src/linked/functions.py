"""Functions that start an expression. Import them together: `from linked import fn`."""

from __future__ import annotations

from typing import TYPE_CHECKING

from . import _model as m
from .errors import QueryError
from .expressions import BoolExpr, Condition, DateExpr, NumExpr, StrExpr, TermExpr, operand
from .metadata import ROOT_SHAPE

if TYPE_CHECKING:
    from .expressions import StrLike


def now() -> DateExpr:
    """The moment the query runs."""
    return DateExpr(m.Call("NOW", ()))


def count() -> NumExpr:
    """How many nodes there are, in a grouped select per group."""
    # The root does not matter: a path without steps is the subject of any shape.
    return NumExpr(m.Call("count", (m.PathValue(m.Path(ROOT_SHAPE)),)))


def concat(*texts: StrLike) -> StrExpr:
    """The texts joined to one."""
    return StrExpr(_joined("CONCAT", texts))


def coalesce(*values: object) -> TermExpr:
    """The first of the values that exists."""
    return TermExpr(_joined("COALESCE", values))


def _joined(name: str, values: tuple[object, ...]) -> m.Call:
    if len(values) < 2:
        raise QueryError(f"{name.lower()}() needs at least two values")
    return m.Call(name, tuple(map(operand, values)))


def if_else(condition: Condition | BoolExpr, then: object, otherwise: object) -> TermExpr:
    """One value or the other: `fn.if_else(Metric.count > 10, "many", "few")`."""
    if not isinstance(condition, (Condition, BoolExpr, TermExpr)):
        raise QueryError(
            f"if_else() needs a condition on the node itself, got {condition!r}; "
            "for the members of a relation use .size() > 0"
        )
    return TermExpr(m.Call("IF", (operand(condition), operand(then), operand(otherwise))))
