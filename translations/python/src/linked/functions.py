"""Expressions that start at no property: `Expr.now()`, `Expr.count()` and the like."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, overload

from . import _model as m
from .errors import QueryError
from .expressions import (
    BoolExpr,
    Condition,
    DateExpr,
    NumExpr,
    Quantifier,
    StrExpr,
    TermExpr,
    operand,
    part_of,
)
from .metadata import ROOT_SHAPE

if TYPE_CHECKING:
    from .expressions import StrLike


class Expr:
    """The expressions that start at no property."""

    @staticmethod
    def now() -> DateExpr:
        """The moment the query runs."""
        return DateExpr(m.Call("NOW", ()))

    @staticmethod
    def count() -> NumExpr:
        """How many nodes there are, in a grouped select per group."""
        # The root does not matter: a path without steps is the subject of any shape.
        return NumExpr(m.Call("count", (m.PathValue(m.Path(ROOT_SHAPE)),)))

    @staticmethod
    def concat(*texts: StrLike) -> StrExpr:
        """The texts joined to one."""
        return StrExpr(_joined("concat", "CONCAT", texts))

    @staticmethod
    def first_defined(*values: object) -> TermExpr:
        """The first of the values that exists."""
        return TermExpr(_joined("first_defined", "COALESCE", values))

    @staticmethod
    def if_then(
        condition: Condition | BoolExpr | TermExpr, then: object, otherwise: object
    ) -> TermExpr:
        """One value or the other: `Expr.if_then(p.age.gt(17), "adult", "child")`."""
        given: Any = condition
        if isinstance(given, Quantifier):
            raise QueryError(
                f"if_then() needs a condition on the node itself, got {condition!r}; "
                "for the members of a relation use .size().gt(0)"
            )
        return TermExpr(m.Call("IF", (part_of(condition), operand(then), operand(otherwise))))

    @overload
    @staticmethod
    def not_(condition: Quantifier) -> Quantifier: ...
    @overload
    @staticmethod
    def not_(condition: Condition | BoolExpr | TermExpr) -> Condition: ...
    @staticmethod
    def not_(condition: Any) -> Any:
        """Whether a condition does not hold. The same as `condition.not_()`."""
        if isinstance(condition, Quantifier):
            return ~condition
        return Condition(m.Not(part_of(condition)))


def _joined(method: str, name: str, values: tuple[object, ...]) -> m.Call:
    if len(values) < 2:
        raise QueryError(f"{method}() needs at least two values")
    return m.Call(name, tuple(map(operand, values)))
