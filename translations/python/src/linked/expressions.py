"""Expressions: what the properties of `p` give in `lambda p: ...`, and everything built from them.

Methods and operators never compute; they describe what the store will compute.
"""

from __future__ import annotations

import operator
from collections.abc import Callable, Iterable
from contextvars import ContextVar
from copy import copy
from dataclasses import replace
from datetime import date
from decimal import Decimal
from functools import reduce
from typing import (
    TYPE_CHECKING,
    Any,
    Generic,
    Literal,
    NoReturn,
    Self,
    TypeAlias,
    TypeVar,
    overload,
)

from . import _model as m
from ._values import LITERAL_TYPES, brief, constant, described, listed, node_id, other_day
from .errors import QueryError, refuses_deep
from .metadata import ROOT_SHAPE, TYPES, PropertyInfo
from .nodes import Node
from .ontologies import shacl, xsd
from .query_context import Context

#: A condition: what `where()` takes.
Predicate: TypeAlias = "Condition | Quantifier | BoolExpr"

ExprT_co = TypeVar("ExprT_co", bound="LiteralExpr", covariant=True)

if TYPE_CHECKING:
    from .relations import Relation
    from .shape import Shape

    StrLike: TypeAlias = "str | StrExpr | TermExpr"
    NumLike: TypeAlias = "int | float | Decimal | NumExpr | TermExpr"
    DateLike: TypeAlias = "date | DateExpr | TermExpr"
    BoolLike: TypeAlias = "bool | Condition | BoolExpr | TermExpr"
    NodeLike: TypeAlias = "Node | Shape | Context | NodeExpr | type[Shape]"


class Symbolic:
    """What stands for something the store knows. Python would take it for a value in places where
    that goes wrong without a word; those are errors."""

    __slots__ = ()

    def __bool__(self) -> NoReturn:
        raise QueryError(
            "a condition has no truth value before the query runs. Combine conditions with "
            ".and_(), .or_() and .not_() (or & | ~ and parentheses) instead of `and`, `or`, `not`, "
            "and write a range as p.age.gt(1).and_(p.age.lt(5)) instead of 1 < p.age < 5"
        )

    __iter__ = None

    if not TYPE_CHECKING:

        def __str__(self) -> NoReturn:
            raise QueryError(
                f"{self!r} is not known before the query runs, so it cannot become part of a "
                "Python string; join texts with .concat() or +, and use repr() to print it"
            )

        def __format__(self, _: str) -> NoReturn:
            self.__str__()

        def __and__(self, _: object) -> NoReturn:
            raise QueryError(PARENTHESES)

        __rand__ = __or__ = __ror__ = __and__

        def __invert__(self) -> NoReturn:
            raise QueryError(PARENTHESES)


PARENTHESES = (
    "& | and ~ combine conditions, and Python applies them before == and <. Put each comparison "
    'in parentheses: (p.name == "Moa") & (p.hobby == "Go")'
)


#: `str` below, inside a class that has a method of that name.
_Text: TypeAlias = str


class EndOfPath(Symbolic):
    """What a path leads to, which can have a name."""

    __slots__ = ()

    def shared_as(self, name: str) -> Self:
        """Names the end of the path, in a selected field: all paths of the query with one name end
        at a common node or value. `[p.hobby.shared_as("own"), p.friends.hobby.shared_as("own")]`
        reads who has a hobby of a friend."""
        return shared_as(self, name)  # type: ignore[no-any-return]

    def shared_with(self, path: object) -> Self:
        """The same name as another path has: `p.hobby.shared_with(hobby)`."""
        return shared_as(self, name_shared_by(path))  # type: ignore[no-any-return]


class ExpressionNode(EndOfPath):
    """A value the store works out."""

    __slots__ = ("_expression", "_filter", "_shared")

    def __init__(self, expression: m.Expression, filter_: m.Filter | None = None) -> None:
        self._expression = expression
        self._filter = filter_
        self._shared: _Text | None = None

    def __repr__(self) -> _Text:
        what = self._expression.path if isinstance(self._expression, m.PathValue) else "..."
        return f"<{type(self).__name__} {what}>"

    # `==` builds a condition, so expressions are equal in sets and dicts only when identical.
    __hash__ = object.__hash__

    def __eq__(self, other: object) -> Condition:  # type: ignore[override]
        return self.equals(other)

    def __ne__(self, other: object) -> Condition:  # type: ignore[override]
        return self.not_equals(other)

    def equals(self, other: Any) -> Condition:
        """Whether the value is this one. The same as `==`."""
        return self._compare("=", other)

    def not_equals(self, other: Any) -> Condition:
        """Whether the value is another one. The same as `!=`."""
        return self._compare("!=", other)

    def _compare(self, operator_: _Text, other: object) -> Condition:
        if other is None:
            raise QueryError(
                "a comparison with None means nothing in a query; use .is_not_defined()"
            )
        self._refuse_other_day(other)
        return Condition(self._call(operator_, other))

    def _call(self, name: _Text, *args: object) -> m.Call:
        return m.Call(name, (operand(self), *map(operand, args)))

    def one_of(self, values: Iterable[Any]) -> Condition:
        """Whether the value is one of these."""
        return self._membership(values, negated=False)

    def not_one_of(self, values: Iterable[Any]) -> Condition:
        """Whether the value is none of these."""
        return self._membership(values, negated=True)

    def _membership(self, values: Iterable[Any], *, negated: bool) -> Condition:
        if not isinstance(values, _Text):
            values = listed(values)
            for value in values:
                self._refuse_other_day(value)
        return Condition(m.Membership(operand(self), _operands(values), negated=negated))

    def _refuse_other_day(self, value: object) -> None:
        value_of = self._expression
        if isinstance(value_of, m.PathValue) and (last := value_of.path.last):
            problem = other_day(value) if last.datatype == xsd.date else None
            if problem:
                raise QueryError(f"{last.label} {problem}")

    def is_defined(self) -> Condition:
        """Whether there is a value."""
        return Condition(self._call("BOUND"))

    def is_not_defined(self) -> Condition:
        """Whether there is no value."""
        return ~self.is_defined()

    def str(self) -> StrExpr:
        """The value as text; for a node its IRI."""
        return StrExpr(self._call("STR"))

    def is_iri(self) -> Condition:
        return Condition(self._call("isIRI"))

    def is_blank(self) -> Condition:
        return Condition(self._call("isBlank"))

    def count_distinct(self) -> NumExpr:
        """How many different values there are, in a grouped select per group."""
        return NumExpr(self._call("count"))

    def __contains__(self, item: object) -> NoReturn:
        raise QueryError("`in` does not work on an expression; use .contains() or .one_of()")


# No class below is the base of another one that queries meet: Python would ask the subclass
# first, and turn `count > size` around into `size < count`. The JSON would no longer be the one
# of the query as written.


class NodeExpr(ExpressionNode):
    """A node: the one that is read (`p.id`), or what a relation leads to (`p.friends.id`)."""

    __slots__ = ()

    def one_of(self, values: Iterable[NodeLike]) -> Condition:
        self._refuse_set("one_of()")
        return super().one_of(values)

    def not_one_of(self, values: Iterable[NodeLike]) -> Condition:
        self._refuse_set("not_one_of()")
        return super().not_one_of(values)

    def _membership(self, values: Iterable[Any], *, negated: bool) -> Condition:
        if not isinstance(values, _Text):
            values = listed(values)
            if any(map(_is_size, values)):
                raise QueryError("a node is compared with nodes, not with a .size()")
        return super()._membership(values, negated=negated)

    def equals(self, other: NodeLike) -> Predicate:  # type: ignore[override]
        """Whether it is this node; of several nodes, whether one of them is."""
        return self == other

    def not_equals(self, other: NodeLike) -> Predicate:  # type: ignore[override]
        """Whether it is another node; of several nodes, whether none of them is this one."""
        return self != other

    @overload  # type: ignore[override]
    def __eq__(self, other: NodeLike) -> Predicate: ...  # type: ignore[overload-overlap]
    @overload
    def __eq__(self, other: object) -> bool: ...
    def __eq__(self, other: object) -> Any:
        path = self._expression.path if isinstance(self._expression, m.PathValue) else None
        may_be_literal = path and path.last and path.last.is_open
        node = _node_operand(other, literal=isinstance(other, LITERAL_TYPES) and may_be_literal)
        if path is None or path.is_single:
            return Condition(m.Call("=", (operand(self), node)))
        # A set equals a node when one of its members does.
        cast = path if path.last is TYPES else replace(path, cast=path.member_shape)
        member = m.Scope()
        itself = m.PathValue(m.Path(path.member_shape, scope=member))
        found = m.Quantifier(cast, m.Call("=", (itself, node)), member)
        return Quantifier(filtered(found, self._filter))

    @overload  # type: ignore[override]
    def __ne__(self, other: NodeLike) -> Predicate: ...  # type: ignore[overload-overlap]
    @overload
    def __ne__(self, other: object) -> bool: ...
    def __ne__(self, other: object) -> Any:
        return ~(self == other)

    __hash__ = object.__hash__

    def _call(self, name: str, *args: object) -> m.Call:
        self._refuse_set(_IN_WORDS.get(name, "this question"))
        return super()._call(name, *args)

    if not TYPE_CHECKING:

        def __getattr__(self, name: str) -> NoReturn:
            if isinstance(self._expression, m.ContextRef) and not name.startswith("__"):
                raise QueryError(
                    f"{self._expression.path}.{name} is two steps from a context, and a query can "
                    "read its own properties only; set a context of its own for the node in between"
                )
            raise AttributeError(f"{type(self).__name__} has no attribute {name}")

    def _refuse_set(self, what: str) -> None:
        value = self._expression
        if isinstance(value, m.PathValue) and not value.path.is_single:
            raise QueryError(
                f"{value.path} holds several nodes, so {what} has no single answer; ask it of the "
                f"members with .some(), .every() or .none()"
            )


#: What a developer calls the functions a node has.
_IN_WORDS = {
    "BOUND": "is_defined()",
    "STR": "str()",
    "isIRI": "is_iri()",
    "isBlank": "is_blank()",
    "count": "count_distinct()",
}


def _node_operand(value: object, *, literal: object = False) -> m.Expression:
    from .relations import Relation

    if (
        literal
        or isinstance(value, (Node, Context, NodeExpr, Relation, TermExpr))
        or described(value)
    ):
        return operand(value)
    if value is None:
        raise QueryError("a comparison with None means nothing in a query; use .is_not_defined()")
    hint = f"; write Node({brief(value)})" if isinstance(value, str) else ""
    raise QueryError(f"a node is compared with a node, not with {brief(value)}{hint}")


class LiteralExpr(ExpressionNode):
    """A literal of any type. `StrExpr`, `NumExpr`, `DateExpr` and `Condition` know more."""

    __slots__ = ()

    def __lt__(self, other: Any) -> Condition:
        return self._compare("<", other)

    def __le__(self, other: Any) -> Condition:
        return self._compare("<=", other)

    def __gt__(self, other: Any) -> Condition:
        return self._compare(">", other)

    def __ge__(self, other: Any) -> Condition:
        return self._compare(">=", other)

    def lt(self, other: Any) -> Condition:
        """Whether the value is less. The same as `<`."""
        return self._compare("<", other)

    def lte(self, other: Any) -> Condition:
        """Whether the value is less or equal. The same as `<=`."""
        return self._compare("<=", other)

    def gt(self, other: Any) -> Condition:
        """Whether the value is greater. The same as `>`."""
        return self._compare(">", other)

    def gte(self, other: Any) -> Condition:
        """Whether the value is greater or equal. The same as `>=`."""
        return self._compare(">=", other)

    def default_to(self, value: Any) -> Self:
        """This value, or another when there is none."""
        return type(self)(self._call("COALESCE", value))

    def min(self) -> Self:
        """The smallest of the values, in a grouped select per group."""
        return type(self)(self._call("min"))

    def max(self) -> Self:
        """The largest of the values, in a grouped select per group."""
        return type(self)(self._call("max"))

    def lang(self) -> StrExpr:
        """The language tag of the text, `""` without one."""
        return StrExpr(self._call("LANG"))

    def datatype(self) -> NodeExpr:
        return NodeExpr(self._call("DATATYPE"))

    def iri(self) -> NodeExpr:
        """The node whose IRI this text is."""
        return NodeExpr(self._call("IRI"))

    def is_literal(self) -> Condition:
        return Condition(self._call("isLiteral"))

    def is_numeric(self) -> Condition:
        return Condition(self._call("isNumeric"))

    def md5(self) -> StrExpr:
        return StrExpr(self._call("MD5"))

    def sha256(self) -> StrExpr:
        return StrExpr(self._call("SHA256"))

    def sha512(self) -> StrExpr:
        return StrExpr(self._call("SHA512"))

    def where(self, condition: Callable[[Self], Predicate]) -> Self:
        """Reads the value only when it meets a condition:
        `p.hobby.where(lambda hobby: hobby.equals("Go"))`.

        For selected and sorted fields. The condition can only be about the value itself.
        """
        return _filtered_literal(self, condition)  # type: ignore[no-any-return]


def _filtered_literal(value: Any, condition: Callable[[Any], Predicate]) -> Any:
    path, member = path_of(value), m.Scope()
    itself = MemberLiteral(m.PathValue(m.Path(ROOT_SHAPE, scope=member)))
    written = condition_model(condition_on(itself, condition))
    filtered = copy(value)
    filtered._filter = filter_on(path, None, written, member)
    return filtered


class TermExpr(LiteralExpr):
    """A value of unknown type, such as a property annotated `One[Any]`."""

    __slots__ = ()


class MemberLiteral(LiteralExpr):
    """One value inside `.where()` on a literal: it can be compared, nothing else."""

    __slots__ = ()

    def _call(self, name: str, *args: object) -> m.Call:
        if name != "=":
            raise QueryError(".where() on a literal takes only .equals() of the value")
        return super()._call(name, *args)


class StrExpr(LiteralExpr):
    """Text."""

    __slots__ = ()

    if TYPE_CHECKING:

        def __eq__(self, other: StrLike) -> Condition: ...  # type: ignore[override]
        def __ne__(self, other: StrLike) -> Condition: ...  # type: ignore[override]
        def __lt__(self, other: StrLike) -> Condition: ...
        def __le__(self, other: StrLike) -> Condition: ...
        def __gt__(self, other: StrLike) -> Condition: ...
        def __ge__(self, other: StrLike) -> Condition: ...
        def equals(self, other: StrLike) -> Condition: ...
        def not_equals(self, other: StrLike) -> Condition: ...
        def lt(self, other: StrLike) -> Condition: ...
        def lte(self, other: StrLike) -> Condition: ...
        def gt(self, other: StrLike) -> Condition: ...
        def gte(self, other: StrLike) -> Condition: ...
        def one_of(self, values: Iterable[StrLike]) -> Condition: ...
        def not_one_of(self, values: Iterable[StrLike]) -> Condition: ...
        def default_to(self, value: StrLike) -> Self: ...

    def __add__(self, other: StrLike) -> StrExpr:
        return self.concat(other)

    def __radd__(self, other: str) -> StrExpr:
        return StrExpr(m.Call("CONCAT", (operand(other), operand(self))))

    def _with_text(self, name: str, *texts: object) -> m.Call:
        # A store cannot do this with a number, and the opposite of what it cannot do is true.
        for text in texts:
            if isinstance(text, LITERAL_TYPES) and not isinstance(text, str):
                raise QueryError(f"this takes text, got {text!r}; use str(...)")
        return self._call(name, *texts)

    def concat(self, *others: StrLike) -> StrExpr:
        return StrExpr(self._with_text("CONCAT", *others))

    def contains(self, text: StrLike) -> Condition:
        return Condition(self._with_text("CONTAINS", text))

    def starts_with(self, text: StrLike) -> Condition:
        return Condition(self._with_text("STRSTARTS", text))

    def ends_with(self, text: StrLike) -> Condition:
        return Condition(self._with_text("STRENDS", text))

    def matches(self, pattern: str, flags: str = "") -> Condition:
        """Whether a regular expression is found in the text. `flags` are any of `i`, `m`, `s`."""
        return Condition(self._with_text("REGEX", pattern, *_regex_flags(flags)))

    def replace(self, pattern: str, by: str, flags: str = "") -> StrExpr:
        """Replaces what a regular expression matches."""
        return StrExpr(self._with_text("REPLACE", pattern, by, *_regex_flags(flags)))

    def substr(self, start: int, length: int | None = None) -> StrExpr:
        """Part of the text. As in SPARQL, the first character is number 1."""
        return StrExpr(self._call("SUBSTR", start, *([] if length is None else [length])))

    def before(self, text: StrLike) -> StrExpr:
        """What stands before the first occurrence of `text`."""
        return StrExpr(self._with_text("STRBEFORE", text))

    def after(self, text: StrLike) -> StrExpr:
        """What stands after the first occurrence of `text`."""
        return StrExpr(self._with_text("STRAFTER", text))

    def ucase(self) -> StrExpr:
        return StrExpr(self._call("UCASE"))

    def lcase(self) -> StrExpr:
        return StrExpr(self._call("LCASE"))

    def strlen(self) -> NumExpr:
        return NumExpr(self._call("STRLEN"))

    def encode_for_uri(self) -> StrExpr:
        return StrExpr(self._call("ENCODE_FOR_URI"))


def _regex_flags(flags: str) -> list[str]:
    if not isinstance(flags, str):
        raise QueryError(f"the flags of a regular expression are text, got {flags!r}")
    unknown = set(flags) - set("ims")
    if unknown:
        raise QueryError(f"unknown regular expression flag {min(unknown)!r}; use i, m and s")
    return [flags] if flags else []


class NumExpr(LiteralExpr):
    """A number."""

    __slots__ = ("_form",)

    def __init__(
        self,
        expression: m.Expression,
        filter_: m.Filter | None = None,
        form: Literal["size", "computed"] | None = None,
    ) -> None:
        super().__init__(expression, filter_)
        # `.size()` is selected as a count of its path, and `x ** 1` as a computed value even
        # though it is a property by itself.
        self._form = form

    if TYPE_CHECKING:

        def __eq__(self, other: NumLike) -> Condition: ...  # type: ignore[override]
        def __ne__(self, other: NumLike) -> Condition: ...  # type: ignore[override]
        def __lt__(self, other: NumLike) -> Condition: ...
        def __le__(self, other: NumLike) -> Condition: ...
        def __gt__(self, other: NumLike) -> Condition: ...
        def __ge__(self, other: NumLike) -> Condition: ...
        def equals(self, other: NumLike) -> Condition: ...
        def not_equals(self, other: NumLike) -> Condition: ...
        def lt(self, other: NumLike) -> Condition: ...
        def lte(self, other: NumLike) -> Condition: ...
        def gt(self, other: NumLike) -> Condition: ...
        def gte(self, other: NumLike) -> Condition: ...
        def one_of(self, values: Iterable[NumLike]) -> Condition: ...
        def not_one_of(self, values: Iterable[NumLike]) -> Condition: ...
        def default_to(self, value: NumLike) -> Self: ...

    def __add__(self, other: NumLike) -> NumExpr:
        return NumExpr(self._call("+", other))

    def __sub__(self, other: NumLike) -> NumExpr:
        return NumExpr(self._call("-", other))

    def __mul__(self, other: NumLike) -> NumExpr:
        return NumExpr(self._call("*", other))

    def __truediv__(self, other: NumLike) -> NumExpr:
        return NumExpr(self._call("/", other))

    # `1 + x` is written `x + 1`. A number minus or divided by an expression does not exist.
    __radd__ = __add__
    __rmul__ = __mul__

    def __pow__(self, exponent: int) -> NumExpr:
        """The same as `.power()`."""
        return self.power(exponent)

    def power(self, exponent: int) -> NumExpr:
        """The value multiplied by itself; the exponent is a whole number from 1 to 20."""
        if not isinstance(exponent, int) or not 1 <= exponent <= 20:
            raise QueryError(f"the exponent must be a whole number from 1 to 20, got {exponent!r}")
        if exponent == 1:
            return NumExpr(operand(self), form="computed")
        return reduce(operator.mul, [self] * (exponent - 1), NumExpr(operand(self)))

    def __abs__(self) -> NumExpr:
        return self.abs()

    def plus(self, other: NumLike) -> NumExpr:
        """The same as `+`."""
        return self + other

    def minus(self, other: NumLike) -> NumExpr:
        """The same as `-`."""
        return self - other

    def times(self, other: NumLike) -> NumExpr:
        """The same as `*`."""
        return self * other

    def divide(self, other: NumLike) -> NumExpr:
        """The same as `/`."""
        return self / other

    def abs(self) -> NumExpr:
        return NumExpr(self._call("ABS"))

    def round(self) -> NumExpr:
        return NumExpr(self._call("ROUND"))

    def ceil(self) -> NumExpr:
        return NumExpr(self._call("CEIL"))

    def floor(self) -> NumExpr:
        return NumExpr(self._call("FLOOR"))


class DateExpr(LiteralExpr):
    """A date or a date with time."""

    __slots__ = ()

    if TYPE_CHECKING:

        def __eq__(self, other: DateLike) -> Condition: ...  # type: ignore[override]
        def __ne__(self, other: DateLike) -> Condition: ...  # type: ignore[override]
        def __lt__(self, other: DateLike) -> Condition: ...
        def __le__(self, other: DateLike) -> Condition: ...
        def __gt__(self, other: DateLike) -> Condition: ...
        def __ge__(self, other: DateLike) -> Condition: ...
        def equals(self, other: DateLike) -> Condition: ...
        def not_equals(self, other: DateLike) -> Condition: ...
        def lt(self, other: DateLike) -> Condition: ...
        def lte(self, other: DateLike) -> Condition: ...
        def gt(self, other: DateLike) -> Condition: ...
        def gte(self, other: DateLike) -> Condition: ...
        def one_of(self, values: Iterable[DateLike]) -> Condition: ...
        def not_one_of(self, values: Iterable[DateLike]) -> Condition: ...
        def default_to(self, value: DateLike) -> Self: ...

    def year(self) -> NumExpr:
        return NumExpr(self._call("YEAR"))

    def month(self) -> NumExpr:
        return NumExpr(self._call("MONTH"))

    def day(self) -> NumExpr:
        return NumExpr(self._call("DAY"))

    def hours(self) -> NumExpr:
        return NumExpr(self._call("HOURS"))

    def minutes(self) -> NumExpr:
        return NumExpr(self._call("MINUTES"))

    def seconds(self) -> NumExpr:
        return NumExpr(self._call("SECONDS"))

    def timezone(self) -> TermExpr:
        """The offset from UTC as a duration."""
        return TermExpr(self._call("TIMEZONE"))

    def tz(self) -> StrExpr:
        """The offset from UTC as written: `"Z"`, `"+02:00"` or `""`."""
        return StrExpr(self._call("TZ"))


class _TruthExpr(LiteralExpr):
    """What `.and_()`, `.or_()` and `.not_()` combine."""

    __slots__ = ()

    if TYPE_CHECKING:

        def __eq__(self, other: BoolLike) -> Condition: ...  # type: ignore[override]
        def __ne__(self, other: BoolLike) -> Condition: ...  # type: ignore[override]
        def equals(self, other: BoolLike) -> Condition: ...
        def not_equals(self, other: BoolLike) -> Condition: ...

    # A condition on members is written first, whatever side it stands on.

    @overload
    def __and__(self, other: Quantifier) -> Quantifier: ...
    @overload
    def __and__(self, other: Condition | BoolExpr | TermExpr) -> Condition: ...
    def __and__(self, other: Any) -> Any:
        return self.and_(_in_parentheses(other))

    @overload
    def __or__(self, other: Quantifier) -> Quantifier: ...
    @overload
    def __or__(self, other: Condition | BoolExpr | TermExpr) -> Condition: ...
    def __or__(self, other: Any) -> Any:
        return self.or_(_in_parentheses(other))

    def __invert__(self) -> Condition:
        return Condition(m.Not(part_of(self)))

    @overload
    def and_(self, other: Quantifier) -> Quantifier: ...
    @overload
    def and_(self, other: Condition | BoolExpr | TermExpr) -> Condition: ...
    def and_(self, other: Any) -> Any:
        """Whether both hold. The same as `&`."""
        if isinstance(other, Quantifier):
            return other.and_(self)  # type: ignore[arg-type]
        return Condition(m.Logic("and", part_of(self), part_of(other)))

    @overload
    def or_(self, other: Quantifier) -> Quantifier: ...
    @overload
    def or_(self, other: Condition | BoolExpr | TermExpr) -> Condition: ...
    def or_(self, other: Any) -> Any:
        """Whether one of the two holds. The same as `|`."""
        if isinstance(other, Quantifier):
            return other.or_(self)  # type: ignore[arg-type]
        return Condition(m.Logic("or", part_of(self), part_of(other)))

    def not_(self) -> Condition:
        """Whether it does not hold. The same as `~`."""
        return ~self


class Condition(_TruthExpr):
    """True or false. Combine conditions with `.and_()`, `.or_()` and `.not_()`."""

    __slots__ = ()


class BoolExpr(_TruthExpr):
    """A boolean property, which is a condition by itself: `.where(lambda p: p.is_real_person)`."""

    __slots__ = ()


def _in_parentheses(value: Any) -> Any:
    """`name.equals("a") & hobby == "b"` reads as `(name.equals("a") & hobby) == "b"`. A property
    that says of itself that it holds true or false can be meant, any other is a mistake."""
    read = getattr(value, "_expression", None) if _is_expression(value) else None
    is_other = isinstance(read, m.PathValue) and not isinstance(value, BoolExpr)
    if is_other or not isinstance(value, Symbolic):
        raise QueryError(PARENTHESES)
    return value


def part_of(value: object) -> m.Expression:
    """What is combined with `.and_()`, `.or_()` and `.not_()`."""
    return _truth_of(value, alone=False)


def _truth_of(value: object, *, alone: bool) -> m.Expression:
    """What holds or not: a condition, or a property that holds true or false. One that states no
    datatype may, so it can be a part of a condition; `alone` it is more likely a mistake."""
    from .relations import Relation

    what = None
    if isinstance(value, (Relation, LiteralSet, ListExpr, ExpressionNode)):
        read = m.PathValue(value._path) if isinstance(value, Relation) else value._expression
        if isinstance(read, (m.PathValue, m.ContextRef)):
            what = _why_no_truth(read.path, alone)
        elif not isinstance(value, (Condition, TermExpr)):
            what = "is a value"
        if what is None:
            return operand(value)
    if what:
        raise QueryError(
            f"{value!r} {what} and is no condition; compare it, such as with .equals(...) or "
            ".is_defined(), or use a property that holds true or false"
        )
    if callable(value) and not isinstance(value, type):
        raise QueryError("the function gives a function; it gives a condition on its parameter")
    raise QueryError(
        f"a condition is needed here, such as p.name.equals('Moa'); got {brief(value)}"
    )


def _why_no_truth(path: m.Path | None, alone: bool) -> str | None:
    prop = path.last if path else None
    if path is None or prop is None:
        return "is a node"
    if prop.datatype is None and _leads_to_nodes(prop):
        return "leads to nodes"
    if not path.is_single:
        return "has several values"
    if prop.datatype is None:
        return "states no datatype" if alone else None
    return None if prop.datatype == xsd.boolean else f"holds <{prop.datatype}>"


def _leads_to_nodes(prop: PropertyInfo) -> bool:
    kind = prop.node_kind
    return bool(prop.value_shape or prop.class_ or (kind and kind != shacl.Literal))


def _model_or_part(value: object) -> m.Condition:
    return value._quantifier if isinstance(value, Quantifier) else part_of(value)


class Quantifier(Symbolic):
    """A condition on the members of a relation, combined with others as any condition."""

    __slots__ = ("_quantifier",)

    def __init__(self, quantifier: m.Quantifier) -> None:
        self._quantifier = quantifier

    def __and__(self, other: Predicate) -> Quantifier:
        return self.and_(_in_parentheses(other))

    def __or__(self, other: Predicate) -> Quantifier:
        return self.or_(_in_parentheses(other))

    def __invert__(self) -> Quantifier:
        negated = m.negate(self._quantifier)
        assert isinstance(negated, m.Quantifier)
        return Quantifier(negated)

    def and_(self, other: Predicate) -> Quantifier:
        """Whether both hold. The same as `&`."""
        return Quantifier(self._quantifier.joined("and", _model_or_part(other)))

    def or_(self, other: Predicate) -> Quantifier:
        """Whether one of the two holds. The same as `|`."""
        return Quantifier(self._quantifier.joined("or", _model_or_part(other)))

    def not_(self) -> Quantifier:
        """Whether it does not hold. The same as `~`."""
        return ~self


class LiteralSet(EndOfPath, Generic[ExprT_co]):
    """A property with several literal values.

    `.equals(value)` holds when one of the values is equal.
    """

    __slots__ = ("_expression", "_filter", "_member", "_shared")

    def __init__(
        self,
        expression: m.Expression,
        filter_: m.Filter | None = None,
        member: type[ExprT_co] | None = None,
    ) -> None:
        self._expression = expression
        self._filter = filter_
        self._member = member or TermExpr
        self._shared: str | None = None

    def __repr__(self) -> str:
        what = self._expression.path if isinstance(self._expression, m.PathValue) else "..."
        return f"<LiteralSet {what}>"

    __hash__ = object.__hash__

    def __eq__(self, other: object) -> Condition:  # type: ignore[override]
        return self._one()._compare("=", other)

    def __ne__(self, other: object) -> Condition:  # type: ignore[override]
        return ~(self == other)

    def equals(self, other: Any) -> Condition:
        """Whether one of the values is this one. The same as `==`."""
        return self._one()._compare("=", other)

    def not_equals(self, other: Any) -> Condition:
        """Whether none of the values is this one. The same as `!=`."""
        return ~self._one()._compare("=", other)

    def _one(self) -> LiteralExpr:
        return self._member(operand(self))

    def size(self) -> NumExpr:
        """How many values there are."""
        return size_of(self)

    def _refuse_of_context(self, what: str) -> None:
        if isinstance(self._expression, m.ContextRef):
            # Core reads the values of the queried node here, not those of the context.
            raise QueryError(
                f"the values read of a context have no .{what}(); compare them with .equals()"
            )

    def min(self) -> ExprT_co:
        self._refuse_of_context("min")
        return self._one().min()  # type: ignore[return-value]

    def max(self) -> ExprT_co:
        self._refuse_of_context("max")
        return self._one().max()  # type: ignore[return-value]

    def where(self, condition: Callable[[ExprT_co], Predicate]) -> Self:
        """Reads only the values that meet a condition:
        `p.tags.where(lambda tag: tag.equals("x"))`."""
        return _filtered_literal(self, condition)  # type: ignore[no-any-return]

    def _refuse(self, what: str) -> NoReturn:
        raise QueryError(
            f"{self!r} holds several values and has no {what}; "
            "it can be selected, compared with .equals(), and has .size(), .min(), .max() and "
            ".where(). For values reached "
            "through a relation, put the condition on its members with .some() or .every()"
        )

    if not TYPE_CHECKING:

        def __getattr__(self, name: str) -> NoReturn:
            if name.startswith("__"):
                raise AttributeError(name)
            self._refuse(f".{name}")

    def _refuse_order(self, other: object) -> NoReturn:
        self._refuse("< or >")

    __lt__ = __le__ = __gt__ = __ge__ = _refuse_order

    __contains__ = ExpressionNode.__contains__


class ListExpr(Symbolic):
    """A list property (`Ordered`). It is read as a whole; select it."""

    __slots__ = ("_expression", "_filter")

    def __init__(self, expression: m.PathValue) -> None:
        self._expression = expression
        self._filter = None

    def __repr__(self) -> str:
        return f"<ListExpr {self._expression.path}>"

    def _refuse(self, *_: object) -> NoReturn:
        raise QueryError(
            f"{self._expression.path} is a list and is read as a whole, its members in order; "
            "it can be selected, and nothing else"
        )

    if not TYPE_CHECKING:

        def __getattr__(self, name: str) -> NoReturn:
            if name.startswith("__"):
                raise AttributeError(name)
            self._refuse()

    if not TYPE_CHECKING:
        __eq__ = __ne__ = __lt__ = __le__ = __gt__ = __ge__ = _refuse
        __hash__ = object.__hash__


# --- into the model -------------------------------------------------------------------------


def path_of(value: object) -> m.Path:
    """The path an expression stands for."""
    from .relations import Relation

    if isinstance(value, Relation):
        return value._path
    inner = getattr(value, "_expression", None) if _is_expression(value) else None
    if not isinstance(inner, m.PathValue):
        raise QueryError(f"a property is needed here, got {brief(value)}")
    return inner.path


def shared_as(value: Any, name: str) -> Any:
    """The path with a name for the node or value that it ends at."""
    if not isinstance(name, str) or not name:
        raise QueryError(f"shared_as() takes a name for the end of the path, got {name!r}")
    if not path_of(value).steps:
        raise QueryError(
            "shared_as() names the end of a path, and the node that is read is no path"
        )
    named = copy(value)
    named._shared = name
    return named


def name_shared_by(path: object) -> str:
    found: str | None = getattr(path, "_shared", None)
    if found is None:
        raise QueryError(
            "shared_with() takes a path that has a name: hobby = "
            "p.friends.hobby.shared_as('hobby'), then p.hobby.shared_with(hobby)"
        )
    return found


def _is_expression(value: object) -> bool:
    return isinstance(value, (ExpressionNode, LiteralSet, ListExpr))


def operand(value: object) -> m.Expression:
    """A value as part of an expression."""
    from .relations import Relation

    if isinstance(value, (ExpressionNode, LiteralSet, Relation)):
        if value._filter is not None and _is_size(value):
            raise QueryError(
                "a count in a condition or computation would leave out the .where() before "
                ".size(); ask for the members with .some(lambda member: ...) instead"
            )
        if value._filter is not None:
            _refuse_filter()
        return m.PathValue(value._path) if isinstance(value, Relation) else value._expression
    if (iri := node_id(value)) is not None:
        return m.NodeRef(iri)
    if isinstance(value, Context):
        return m.ContextRef(value.name)
    if isinstance(value, LITERAL_TYPES):
        return constant(value)
    if isinstance(value, Quantifier):
        raise QueryError("a condition on the members of a relation is no value; use it in .where()")
    if isinstance(value, ListExpr):
        value._refuse()
    if value is None:
        raise QueryError(
            "None is no value in an expression; use .is_not_defined() or .default_to()"
        )
    if isinstance(value, type):
        raise QueryError(
            f"{value.__name__} is a class; the node that is read is the parameter of the function, "
            "the p in lambda p: ..."
        )
    raise QueryError(f"{brief(value)} cannot be used in a query")


def _operands(values: Iterable[object]) -> tuple[m.Expression, ...]:
    if isinstance(values, str):
        raise QueryError(f"one_of() takes a list of values, got the string {brief(values)}")
    values = listed(values)
    return tuple(map(operand, values))


def condition_model(value: object) -> m.Condition:
    """A condition as `where()` and the like take it."""
    return value._quantifier if isinstance(value, Quantifier) else _truth_of(value, alone=True)


def _is_size(value: object) -> bool:
    return isinstance(value, NumExpr) and value._form == "size"


def size_of(value: LiteralSet[Any] | Relation) -> NumExpr:
    if isinstance(value, LiteralSet) and isinstance(value._expression, m.ContextRef):
        return NumExpr(m.Call("count", (value._expression,)), None, "size")
    path, filter_ = path_of(value), value._filter
    if value._shared:
        raise QueryError(
            f"{path.in_python()} has the name {value._shared!r} for its values, and their count "
            "cannot have it; count the path without the name"
        )
    if filter_ and isinstance(value, LiteralSet) and filter_.segment == len(path.steps) - 1:
        raise QueryError(
            f"the count of {path.in_python()} cannot have a filter on its values; count without it"
        )
    return NumExpr(m.Call("count", (m.PathValue(path),)), filter_, "size")


def filtered(quantifier: m.Quantifier, filter_: m.Filter | None) -> m.Quantifier:
    """A condition on the members that a filter leaves, as one on all of them."""
    if filter_ is None:
        return quantifier
    path, at = quantifier.path, filter_.segment + 1
    if at == len(path.steps):
        condition = m.moved(filter_.condition, path.member_shape, filter_.scope, quantifier.scope)
        return replace(quantifier, predicate=m.both(condition, quantifier.predicate))
    # The filter is on a relation before: one of its members meets it, and has one that is found.
    before = m.Path(path.root, path.steps[:at], path.steps[at].cast, path.scope)
    member = m.Path(before.member_shape, scope=filter_.scope)
    rest = replace(
        member, steps=(m.Step(path.steps[at].prop), *path.steps[at + 1 :]), cast=path.cast
    )
    condition = m.moved(filter_.condition, member.root, filter_.scope, filter_.scope)
    found = replace(quantifier, path=rest, negated=False)
    return m.Quantifier(before, m.both(condition, found), filter_.scope, quantifier.negated)


def _refuse_filter() -> NoReturn:
    raise QueryError(
        "a filter with .where() works in selected and sorted fields, and right before .some(), "
        ".none(), .every() and .equals() of a relation; elsewhere use .some(lambda member: ...)"
    )


#: The node of the innermost function of a query that runs, for `Shape.match()`.
_NODE: ContextVar[m.Path | None] = ContextVar("linked.node", default=None)


def called(function: Callable[[Any], Any], node: Any) -> Any:
    """What a function of a query gives for its node."""
    literal = isinstance(node, TermExpr)  # what .having() is about is no node
    before = _NODE.set(None if literal else path_of(node))
    try:
        return function(node)
    finally:
        _NODE.reset(before)


def node_here() -> m.Path | None:
    return _NODE.get()


@refuses_deep
def condition_on(member: Any, function: object) -> Predicate:
    """What a function says of a member; the one form a condition is written in."""
    if not callable(function) or isinstance(function, type):
        raise QueryError(
            "a condition is written as a function: lambda p: p.name.equals('Moa'); "
            f"got {brief(function)}"
        )
    condition: Any = called(function, member)
    condition_model(condition)
    given: Predicate = condition
    return given


def filter_on(
    path: m.Path, existing: m.Filter | None, condition: m.Condition, member: m.Scope
) -> m.Filter:
    """A filter on the values a path ends in, each the node of `member`."""
    if existing is not None:
        raise QueryError(
            "a path can hold one .where(); put the second condition on the members with "
            ".some() or .every() inside the first, or in a nested .select()"
        )
    return m.Filter(len(path.steps) - 1, condition, member, path.cast)
