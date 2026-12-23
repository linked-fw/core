"""The errors this library raises for wrong input."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from functools import wraps
from typing import ParamSpec, TypeVar

ParamsT = ParamSpec("ParamsT")
ResultT = TypeVar("ResultT")


class LinkedError(Exception):
    """Base class of every error of this library."""


class ShapeError(LinkedError, TypeError):
    """A shape is declared wrongly."""


class QueryError(LinkedError, TypeError):
    """A query asks for something that cannot be expressed."""


class UnknownPropertyError(QueryError, AttributeError):
    """A shape has no property with this name."""


class ValidationError(LinkedError, ValueError):
    """The data of a mutation does not fit its shape. `problems` lists everything that is wrong."""

    def __init__(self, problems: Iterable[str]) -> None:
        self.problems = tuple(problems)
        super().__init__("\n".join(self.problems))


def refuses_deep(function: Callable[ParamsT, ResultT]) -> Callable[ParamsT, ResultT]:
    """For functions that follow a query inwards, as far as Python lets them."""

    @wraps(function)
    def follow(*args: ParamsT.args, **kwargs: ParamsT.kwargs) -> ResultT:
        try:
            return function(*args, **kwargs)
        except RecursionError:
            raise QueryError(
                "the query is nested too deeply; for many values of one property use .in_()"
            ) from None

    return follow
