"""The query extension of the contract: whole numbers from one to another, `"1..5"`."""

import re

from linked import QueryExtension, QueryFunction, ValueType
from linked.expressions import Condition, LiteralExpr, LiteralSet, NumExpr

from . import Terms

field = Terms("https://example.org/field/")


class SpanExpr(LiteralExpr):
    """What a query can do with a span."""

    def measure(self) -> NumExpr:
        return NumExpr(span.call("measure", self))

    def widen(self, by: float | NumExpr) -> "SpanExpr":
        return SpanExpr(span.call("widen", self, by))

    def overlaps(self, other: "Span | SpanExpr") -> Condition:
        return Condition(span.call("overlaps", self, other))

    def equals(self, other: "Span | SpanExpr") -> Condition:
        return Condition(span.call("same", self, other))

    def hull(self) -> "SpanExpr":
        return SpanExpr(span.call("hull", self))


class SpanSet(LiteralSet[SpanExpr]):
    """Several spans."""

    def hull(self) -> SpanExpr:
        return SpanExpr(span.call("hull", self))


class Span(ValueType[SpanExpr, SpanSet], datatype=field.span):
    """`Span("1..5")`"""

    @classmethod
    def check(cls, text: str) -> None:
        if not re.fullmatch(r"-?\d+\.\.-?\d+", text):
            raise ValueError(f"{text!r} is no span")


span = QueryExtension(
    "span",
    functions={
        "overlaps": field.overlaps,
        "measure": QueryFunction(field.measure, trailing=(field.whole,)),
        "widen": field.widen,
        "same": field.same,
    },
    aggregates={"hull": field.hull},
    values=[Span],
)
