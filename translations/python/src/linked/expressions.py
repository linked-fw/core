"""Expressions: what the attributes of a shape class give, and everything built from them.

Operators and methods never compute; they describe what the store will compute.
"""

from __future__ import annotations

import operator
from collections.abc import Callable, Iterable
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
from ._values import LITERAL_TYPES, constant, listed
from .errors import QueryError
from .metadata import TYPES
from .nodes import Node
from .query_context import Context

#: A condition: what `where()` takes.
Predicate: TypeAlias = "Condition | Quantifier"

ExprT_co = TypeVar("ExprT_co", bound="LiteralExpr", covariant=True)

if TYPE_CHECKING:
    from .relations import Relation

    StrLike: TypeAlias = "str | StrExpr | TermExpr"
    NumLike: TypeAlias = "int | float | Decimal | NumExpr | TermExpr"
    DateLike: TypeAlias = "date | DateExpr | TermExpr"
    BoolLike: TypeAlias = "bool | Condition | BoolExpr | TermExpr"
    NodeLike: TypeAlias = "Node | Context | NodeExpr"


class Symbolic:
    """What stands for something the store knows. Python would take it for a value in places where
    that goes wrong without a word; those are errors."""

    __slots__ = ()

    def __bool__(self) -> NoReturn:
        raise QueryError(
            "a condition has no truth value before the query runs. Combine conditions with "
            "& | ~ and parentheses instead of `and`, `or`, `not`, and write a range as "
            "(x > 1) & (x < 5) instead of 1 < x < 5"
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
    'in parentheses: (Person.name == "Moa") & (Person.hobby == "Go")'
)


class Expr(Symbolic):
    """A value the store works out. Compare it with `==`, `!=` and `.in_()`."""

    __slots__ = ("_expression", "_filter")

    def __init__(self, expression: m.Expression, filter_: m.Filter | None = None) -> None:
        self._expression = expression
        self._filter = filter_

    def __repr__(self) -> str:
        what = self._expression.path if isinstance(self._expression, m.PathValue) else "..."
        return f"<{type(self).__name__} {what}>"

    # `==` builds a condition, so expressions are equal in sets and dicts only when identical.
    __hash__ = object.__hash__

    def __eq__(self, other: object) -> Condition:  # type: ignore[override]
        return self._compare("=", other)

    def __ne__(self, other: object) -> Condition:  # type: ignore[override]
        return self._compare("!=", other)

    def _compare(self, operator_: str, other: object) -> Condition:
        if other is None:
            raise QueryError("a comparison with None means nothing in a query; use .is_missing()")
        return Condition(self._call(operator_, other))

    def _call(self, name: str, *args: object) -> m.Call:
        if isinstance(self._expression, m.PathValue) and any(map(_is_size, args)):
            # Core writes the relation itself here, without the count.
            raise QueryError(
                "a property cannot be combined with a .size() on its right; put the .size() first: "
                "Person.friends.size() > Person.age"
            )
        return m.Call(name, (operand(self), *map(operand, args)))

    def in_(self, values: Iterable[Any]) -> Condition:
        """Whether the value is one of these."""
        self._refuse_size_in()
        return Condition(m.Membership(operand(self), _operands(values), negated=False))

    def not_in(self, values: Iterable[Any]) -> Condition:
        """Whether the value is none of these."""
        self._refuse_size_in()
        return Condition(m.Membership(operand(self), _operands(values), negated=True))

    def _refuse_size_in(self) -> None:
        if _is_size(self):
            # Core writes the relation itself here, without the count.
            raise QueryError("a .size() has no in_(); write (size == 1) | (size == 2)")

    def is_defined(self) -> Condition:
        """Whether there is a value."""
        return Condition(self._call("BOUND"))

    def is_missing(self) -> Condition:
        """Whether there is no value."""
        return ~self.is_defined()

    def to_str(self) -> StrExpr:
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
        raise QueryError("`in` does not work on an expression; use .contains() or .in_()")


# No class below is the base of another one that queries meet: Python would ask the subclass
# first, and turn `count > size` around into `size < count`. The JSON would no longer be the one
# of the query as written.


class NodeExpr(Expr):
    """A node: the subject (`Person.id`), or what a relation leads to (`Person.friends.id`)."""

    __slots__ = ()

    def in_(self, values: Iterable[NodeLike]) -> Condition:
        self._refuse_set("in_()")
        return super().in_(values)

    def not_in(self, values: Iterable[NodeLike]) -> Condition:
        self._refuse_set("not_in()")
        return super().not_in(values)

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
        # A set equals a node when one of its members does. A path would start at that member.
        if any(m.paths_in(node)):
            raise QueryError(
                f"{path.in_python()} holds several nodes, and they cannot be compared with what "
                "is read of the queried node; compare them with a Node or a context"
            )
        operand(self)  # refuses a filter
        cast = path if path.last is TYPES else replace(path, cast=path.member_shape)
        itself = m.PathValue(m.Path(path.member_shape))
        return Quantifier(m.Quantifier(cast, m.Call("=", (itself, node))))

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

    def _refuse_set(self, what: str) -> None:
        value = self._expression
        if isinstance(value, m.PathValue) and not value.path.is_single:
            raise QueryError(
                f"{value.path} holds several nodes, so {what} has no single answer; ask it of the "
                f"members with .any(), .all() or .none()"
            )


#: What a developer calls the functions a node has.
_IN_WORDS = {
    "BOUND": "is_defined()",
    "STR": "to_str()",
    "isIRI": "is_iri()",
    "isBlank": "is_blank()",
    "count": "count_distinct()",
}


def _node_operand(value: object, *, literal: object = False) -> m.Expression:
    from .relations import Relation

    if literal or isinstance(value, (Node, Context, NodeExpr, Relation, TermExpr)):
        return operand(value)
    if value is None:
        raise QueryError("a comparison with None means nothing in a query; use .is_missing()")
    hint = f"; write Node({value!r})" if isinstance(value, str) else ""
    raise QueryError(f"a node is compared with a node, not with {value!r}{hint}")


class LiteralExpr(Expr):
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

    def default(self, value: Any) -> Self:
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

    def to_iri(self) -> NodeExpr:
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
        """Reads the value only when it meets a condition: `.where(lambda hobby: hobby == "Go")`.

        For selected and sorted fields. The condition can only compare the value itself.
        """
        return _filtered_literal(self, condition)  # type: ignore[no-any-return]


def _filtered_literal(value: Any, condition: Callable[[Any], Predicate]) -> Any:
    path = path_of(value)
    member = MemberLiteral(m.PathValue(m.Path(path.root)))
    return type(value)(value._expression, filter_on(path, None, condition(member)))


class TermExpr(LiteralExpr):
    """A value of unknown type, such as a property annotated `One[Any]`."""

    __slots__ = ()


class MemberLiteral(LiteralExpr):
    """One value inside `.where()` on a literal: it can be compared, nothing else."""

    __slots__ = ()

    def _call(self, name: str, *args: object) -> m.Call:
        if name != "=":
            raise QueryError(".where() on a literal takes only `==` comparisons of the value")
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
        def in_(self, values: Iterable[StrLike]) -> Condition: ...
        def not_in(self, values: Iterable[StrLike]) -> Condition: ...
        def default(self, value: StrLike) -> Self: ...

    def __add__(self, other: StrLike) -> StrExpr:
        return self.concat(other)

    def __radd__(self, other: str) -> StrExpr:
        return StrExpr(m.Call("CONCAT", (operand(other), operand(self))))

    def concat(self, *others: StrLike) -> StrExpr:
        return StrExpr(self._call("CONCAT", *others))

    def contains(self, text: StrLike) -> Condition:
        return Condition(self._call("CONTAINS", text))

    def startswith(self, text: StrLike) -> Condition:
        return Condition(self._call("STRSTARTS", text))

    def endswith(self, text: StrLike) -> Condition:
        return Condition(self._call("STRENDS", text))

    def matches(self, pattern: str, flags: str = "") -> Condition:
        """Whether a regular expression is found in the text. `flags` are any of `i`, `m`, `s`."""
        return Condition(self._call("REGEX", pattern, *_regex_flags(flags)))

    def replace(self, pattern: str, by: str, flags: str = "") -> StrExpr:
        """Replaces what a regular expression matches."""
        return StrExpr(self._call("REPLACE", pattern, by, *_regex_flags(flags)))

    def substr(self, start: int, length: int | None = None) -> StrExpr:
        """Part of the text. As in SPARQL, the first character is number 1."""
        return StrExpr(self._call("SUBSTR", start, *([] if length is None else [length])))

    def before(self, text: StrLike) -> StrExpr:
        """What stands before the first occurrence of `text`."""
        return StrExpr(self._call("STRBEFORE", text))

    def after(self, text: StrLike) -> StrExpr:
        """What stands after the first occurrence of `text`."""
        return StrExpr(self._call("STRAFTER", text))

    def upper(self) -> StrExpr:
        return StrExpr(self._call("UCASE"))

    def lower(self) -> StrExpr:
        return StrExpr(self._call("LCASE"))

    def length(self) -> NumExpr:
        return NumExpr(self._call("STRLEN"))

    def encode_for_uri(self) -> StrExpr:
        return StrExpr(self._call("ENCODE_FOR_URI"))


def _regex_flags(flags: str) -> list[str]:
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
        def in_(self, values: Iterable[NumLike]) -> Condition: ...
        def not_in(self, values: Iterable[NumLike]) -> Condition: ...
        def default(self, value: NumLike) -> Self: ...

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
        """The value multiplied by itself; the exponent is a whole number from 1 to 20."""
        if not isinstance(exponent, int) or not 1 <= exponent <= 20:
            raise QueryError(f"the exponent must be a whole number from 1 to 20, got {exponent!r}")
        if exponent == 1:
            return NumExpr(operand(self), form="computed")
        return reduce(operator.mul, [self] * (exponent - 1), NumExpr(operand(self)))

    def __abs__(self) -> NumExpr:
        return NumExpr(self._call("ABS"))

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
        def in_(self, values: Iterable[DateLike]) -> Condition: ...
        def not_in(self, values: Iterable[DateLike]) -> Condition: ...
        def default(self, value: DateLike) -> Self: ...

    @property
    def year(self) -> NumExpr:
        return NumExpr(self._call("YEAR"))

    @property
    def month(self) -> NumExpr:
        return NumExpr(self._call("MONTH"))

    @property
    def day(self) -> NumExpr:
        return NumExpr(self._call("DAY"))

    @property
    def hour(self) -> NumExpr:
        return NumExpr(self._call("HOURS"))

    @property
    def minute(self) -> NumExpr:
        return NumExpr(self._call("MINUTES"))

    @property
    def second(self) -> NumExpr:
        return NumExpr(self._call("SECONDS"))

    @property
    def timezone(self) -> TermExpr:
        """The offset from UTC as a duration."""
        return TermExpr(self._call("TIMEZONE"))

    @property
    def tz(self) -> StrExpr:
        """The offset from UTC as written: `"Z"`, `"+02:00"` or `""`."""
        return StrExpr(self._call("TZ"))


class _TruthExpr(LiteralExpr):
    """What `&`, `|` and `~` combine."""

    __slots__ = ()

    if TYPE_CHECKING:

        def __eq__(self, other: BoolLike) -> Condition: ...  # type: ignore[override]
        def __ne__(self, other: BoolLike) -> Condition: ...  # type: ignore[override]

    # A condition on members is written first, whatever side it stands on.

    @overload
    def __and__(self, other: Quantifier) -> Quantifier: ...
    @overload
    def __and__(self, other: Condition | BoolExpr) -> Condition: ...
    def __and__(self, other: Any) -> Any:
        if isinstance(other, Quantifier):
            return other & self  # type: ignore[operator]
        return Condition(m.Logic("and", operand(self), _right_condition(self, other)))

    @overload
    def __or__(self, other: Quantifier) -> Quantifier: ...
    @overload
    def __or__(self, other: Condition | BoolExpr) -> Condition: ...
    def __or__(self, other: Any) -> Any:
        if isinstance(other, Quantifier):
            return other | self  # type: ignore[operator]
        return Condition(m.Logic("or", operand(self), _right_condition(self, other)))

    def __invert__(self) -> Condition:
        return Condition(m.Not(operand(self)))


class Condition(_TruthExpr):
    """True or false. Combine conditions with `&`, `|` and `~`."""

    __slots__ = ()


class BoolExpr(_TruthExpr):
    """A boolean property. Inside `&`, `|` and `~` it is a condition by itself."""

    __slots__ = ()

    def is_(self, value: bool) -> Condition:
        """The same as `== value`, for linters that object to comparing with `True`."""
        return self == value


def _right_condition(left: _TruthExpr, other: object) -> m.Expression:
    if not isinstance(other, (_TruthExpr, TermExpr)):
        raise QueryError(f"got {other!r}: {PARENTHESES}")
    # Core takes a property by itself only on the right of another one.
    if not (_is_property(left) and isinstance(other, BoolExpr)):
        _refuse_property(other)
    return operand(other)


def _is_property(value: Expr) -> bool:
    return isinstance(value._expression, m.PathValue)


def _refuse_property(value: object) -> None:
    """A boolean property is no condition where core does not take it as one."""
    if not isinstance(value, (_TruthExpr, TermExpr)):
        return
    match value._expression:
        case m.PathValue(path):
            name = path.in_python()
        case m.ContextRef(context, label):
            name = f"context({context!r})[... {label}]"
        case _:
            return
    raise QueryError(f"{name} alone is no condition here; write ({name} == True) or .is_(True)")


class Quantifier(Symbolic):
    """A condition on the members of a relation. Combine it with `&`, `|` and `~`."""

    __slots__ = ("_quantifier",)

    def __init__(self, quantifier: m.Quantifier) -> None:
        self._quantifier = quantifier

    def __and__(self, other: Predicate) -> Quantifier:
        return Quantifier(self._quantifier.joined("and", condition_model(other)))

    def __or__(self, other: Predicate) -> Quantifier:
        return Quantifier(self._quantifier.joined("or", condition_model(other)))

    def __invert__(self) -> Quantifier:
        negated = m.negate(self._quantifier)
        assert isinstance(negated, m.Quantifier)
        return Quantifier(negated)


class LiteralSet(Symbolic, Generic[ExprT_co]):
    """A property with several literal values.

    `== value` holds when one of the values is equal.
    """

    __slots__ = ("_expression", "_filter", "_member")

    def __init__(
        self,
        expression: m.Expression,
        filter_: m.Filter | None = None,
        member: type[ExprT_co] | None = None,
    ) -> None:
        self._expression = expression
        self._filter = filter_
        self._member = member or TermExpr

    def __repr__(self) -> str:
        what = self._expression.path if isinstance(self._expression, m.PathValue) else "..."
        return f"<LiteralSet {what}>"

    __hash__ = object.__hash__

    def __eq__(self, other: object) -> Condition:  # type: ignore[override]
        return self._one() == other

    def __ne__(self, other: object) -> Condition:  # type: ignore[override]
        return ~(self == other)

    def _one(self) -> LiteralExpr:
        return self._member(operand(self))

    def size(self) -> NumExpr:
        """How many values there are."""
        self._refuse_of_context("size")
        return size_of(self)

    def _refuse_of_context(self, what: str) -> None:
        if isinstance(self._expression, m.ContextRef):
            # Core reads the values of the queried node here, not those of the context.
            raise QueryError(
                f"the values read of a context have no .{what}(); compare them with =="
            )

    def min(self) -> ExprT_co:
        self._refuse_of_context("min")
        return self._one().min()  # type: ignore[return-value]

    def max(self) -> ExprT_co:
        self._refuse_of_context("max")
        return self._one().max()  # type: ignore[return-value]

    def where(self, condition: Callable[[ExprT_co], Predicate]) -> Self:
        """Reads only the values that meet a condition: `.where(lambda tag: tag == "x")`."""
        filtered = _filtered_literal(self, condition)
        filtered._member = self._member
        return filtered  # type: ignore[no-any-return]

    def _refuse(self, what: str) -> NoReturn:
        raise QueryError(
            f"{self!r} holds several values and has no {what}; it can be selected, "
            "compared with ==, and has .size(), .min(), .max() and .where(). For values reached "
            "through a relation, put the condition on its members with .any() or .all()"
        )

    if not TYPE_CHECKING:

        def __getattr__(self, name: str) -> NoReturn:
            if name.startswith("__"):
                raise AttributeError(name)
            self._refuse(f".{name}")

    def _refuse_order(self, other: object) -> NoReturn:
        self._refuse("< or >")

    __lt__ = __le__ = __gt__ = __ge__ = _refuse_order

    __contains__ = Expr.__contains__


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
        raise QueryError(f"a property is needed here, got {value!r}")
    return inner.path


def _is_expression(value: object) -> bool:
    return isinstance(value, (Expr, LiteralSet, ListExpr))


def operand(value: object) -> m.Expression:
    """A value as part of an expression."""
    from .relations import Relation

    if isinstance(value, (Expr, LiteralSet, Relation)):
        if value._filter is not None and _is_size(value):
            raise QueryError(
                "a count in a condition or computation would leave out the .where() before "
                ".size(); ask for the members with .any(condition) instead"
            )
        if value._filter is not None:
            raise QueryError(
                "a filter with .where() works in selected and sorted fields only; "
                "in a condition use .any(condition)"
            )
        return m.PathValue(value._path) if isinstance(value, Relation) else value._expression
    if isinstance(value, Node):
        return m.NodeRef(value.id)
    if isinstance(value, Context):
        return m.ContextRef(value.name)
    if isinstance(value, LITERAL_TYPES):
        return constant(value)
    if isinstance(value, Quantifier):
        raise QueryError("a condition on the members of a relation is no value; use it in .where()")
    if isinstance(value, ListExpr):
        value._refuse()
    if value is None:
        raise QueryError("None is no value in an expression; use .is_missing() or .default()")
    if isinstance(value, type):
        name = value.__name__
        raise QueryError(f"{name} is a class; for the node itself use {name}.id")
    raise QueryError(f"{value!r} cannot be used in a query")


def _operands(values: Iterable[object]) -> tuple[m.Expression, ...]:
    if isinstance(values, str):
        raise QueryError(f"in_() takes a list of values, got the string {values!r}")
    values = listed(values)
    if any(map(_is_size, values)):
        raise QueryError("in_() cannot have a .size() among its values; compare it with ==")
    return tuple(map(operand, values))


def condition_model(value: object) -> m.Condition:
    """A condition as `where()` and the like take it."""
    if isinstance(value, Quantifier):
        return value._quantifier
    _refuse_property(value)
    if isinstance(value, (Condition, TermExpr)):
        return operand(value)
    raise QueryError(f"a condition is needed here, such as Person.name == 'Moa'; got {value!r}")


def _is_size(value: object) -> bool:
    return isinstance(value, NumExpr) and value._form == "size"


def size_of(value: LiteralSet[Any] | Relation) -> NumExpr:
    path, filter_ = path_of(value), value._filter
    # The count is of the whole path: core leaves out a filter on its last relation (SPEC 8 and
    # 19). Any other filter is refused rather than lost.
    if filter_ and (isinstance(value, LiteralSet) or filter_.segment != len(path.steps) - 1):
        raise QueryError(
            f"the count of {path.in_python()} would leave out the filter; count without it, or "
            "read the values with .where(...).select(...)"
        )
    return NumExpr(m.Call("count", (m.PathValue(path),)), filter_, "size")


def filter_on(path: m.Path, existing: m.Filter | None, condition: Predicate) -> m.Filter:
    """A filter on the values a path ends in."""
    if existing is not None:
        raise QueryError(
            "a path can hold one .where(); put the second condition on the members with "
            ".any() or .all() inside the first, or in a nested .select()"
        )
    model = condition_model(condition)
    return m.Filter(len(path.steps) - 1, model, path.cast).rooted_on(path)
