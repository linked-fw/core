"""From Python values to the constants of a query."""

from __future__ import annotations

import math
from collections.abc import Iterable
from datetime import UTC, date, datetime, time
from decimal import Decimal
from typing import TypeAlias, TypeVar

from ._model import Constant
from .errors import QueryError
from .literals import TypedLiteral

#: A Python value that is one literal.
Literal: TypeAlias = "str | bool | int | float | Decimal | date | datetime | TypedLiteral"
LITERAL_TYPES = (str, bool, int, float, Decimal, date, TypedLiteral)

ItemT = TypeVar("ItemT")


def described(value: object) -> bool:
    """Whether it is an instance of a shape."""
    from .shape import Shape

    return isinstance(value, Shape)


def node_id(value: object) -> str | None:
    """The IRI of a node given as a term, or as an instance of a shape that has one."""
    from .nodes import Node

    if isinstance(value, Node):
        return value.id
    if not described(value):
        return None
    found: str | None = value.id  # type: ignore[attr-defined]
    if found is None:
        raise QueryError(f"this {type(value).__name__} has no id, so it names no node")
    return found


def brief(value: object) -> str:
    """A value as errors show it: of an instance of a shape only the class and the id."""
    if described(value):
        found: str | None = value.id  # type: ignore[attr-defined]
        return f"{type(value).__name__}({'' if found is None else f'id={found!r}'})"
    if isinstance(value, (list, tuple)):
        return f"[{', '.join(map(brief, value))}]"
    if isinstance(value, dict):
        return f"{{{', '.join(f'{key!r}: {brief(item)}' for key, item in value.items())}}}"
    return repr(value)


def listed(values: Iterable[ItemT]) -> tuple[ItemT, ...]:
    """The values as they are now, in their order. A set has none that is the same every time."""
    if isinstance(values, (set, frozenset)):
        raise QueryError(
            "a set has no fixed order, so the same query would not always give the same JSON; "
            "give a list, such as sorted(...)"
        )
    if not isinstance(values, Iterable):
        raise QueryError(f"a list is needed here, got {brief(values)}")
    return tuple(values)


def constant(value: Literal) -> Constant:
    if isinstance(value, date):
        return Constant(moment(value))
    if isinstance(value, (str, bool, TypedLiteral)):
        return Constant(value)
    return Constant(number(value))


def number(value: float | Decimal) -> float:
    """Numbers travel as doubles. One that a double cannot hold is refused, not rounded."""
    try:
        double = float(value)
    except OverflowError:
        double = math.inf
    if not math.isfinite(double):
        raise QueryError(f"{value} cannot be sent; a number must be finite")
    # A Decimal is compared by the digits that will be written.
    exact = Decimal(repr(double)) == value if isinstance(value, (int, Decimal)) else True
    if not exact:
        raise QueryError(
            f"{value} has more digits than a number in a query can carry ({double!r}); "
            "round it first, such as round(value, 2), or keep it as a string"
        )
    return double


def other_day(value: object) -> str | None:
    """A moment is written in UTC, where it can be on another day than the one that was given."""
    if isinstance(value, datetime) and value.tzinfo and moment(value).date() != value.date():
        return (
            f"is a day, and {value.isoformat()} is on another day in UTC; give the day that is "
            "meant, such as .date()"
        )
    return None


def moment(value: date) -> datetime:
    """Dates travel as a moment in UTC; one without a time is midnight."""
    if not isinstance(value, datetime):
        return datetime.combine(value, time(), UTC)
    if value.tzinfo is None:
        raise QueryError(
            f"{value!r} has no time zone, so it names no moment; "
            "use datetime(..., tzinfo=UTC) or .astimezone()"
        )
    return value.astimezone(UTC)
