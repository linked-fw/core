"""The errors this library raises."""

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


class UnknownPrefixError(QueryError):
    """A prefixed name has a prefix that is not known."""

    def __init__(self, prefix: str, value: str) -> None:
        self.prefix = prefix
        self.value = value
        known = (
            f"unknown prefix {prefix!r} in {value!r}"
            if ":" in value
            else (f"{value!r} is neither an IRI nor a prefixed name")
        )
        super().__init__(f"{known}; add the prefix with Prefix.load(), or write the full IRI")


class UnresolvedContextError(QueryError):
    """A query needs the node of a context, and nothing is set for it. Nothing was sent."""

    def __init__(self, name: str) -> None:
        self.name = name
        super().__init__(
            f"nothing is set for the context {name!r}, so this query was not sent; set it with "
            "use_query_context() or set_query_context()"
        )


class DatasetError(LinkedError):
    """A query cannot run where it should, or went wrong there."""

    #: Whether this is a write or a commit that may have been carried out all the same: it was sent,
    #: and the store gave no answer of its own. Only a read tells.
    outcome_unknown: bool = False


class AnswerError(LinkedError, ValueError):
    """What a store answered does not fit the query."""


class TransactionEndedError(DatasetError):
    """The transaction is over."""


class GraphQueryError(DatasetError):
    """A store refused to create, change or drop a named graph; `code` says why."""

    def __init__(self, code: str, message: str, graph: str | None = None) -> None:
        self.code = code
        self.graph = graph
        super().__init__(message)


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
                "the query is nested too deeply; for many values of one property use .one_of()"
            ) from None

    return follow
