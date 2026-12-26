"""What a package adds to the query language: functions, aggregates and types of values.

```python
class LengthExpr(LiteralExpr):
    def in_metres(self) -> NumExpr:
        return NumExpr(units.call("inMetres", self))


class Length(ValueType[LengthExpr, LiteralSet[LengthExpr]], datatype=unit.length):
    \"\"\"A length with its unit: `Length("3 km")`.\"\"\"


units = QueryExtension("units", functions={"inMetres": unit.inMetres}, values=[Length])
```

A property `One[Length]` then has `.in_metres()` in a query, and is read as a `Length`. Such a query
goes only to a store that lists `"units"` in `supports`.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any, ClassVar, Generic, TypeVar, get_args, get_origin

from .errors import QueryError, ShapeError, refuses_deep
from .literals import TypedLiteral
from .nodes import Node, is_absolute_iri

if TYPE_CHECKING:
    from ._model import Call

ExprT_co = TypeVar("ExprT_co", covariant=True)
SetT_co = TypeVar("SetT_co", covariant=True)

#: What a store can support of core itself, see `Dataset.supports`.
CORE_FEATURES = frozenset(
    {
        *("groupBy", "min", "max", "sharedNodes", "ask", "transactions"),
        *("shapelessDelete", "triples", "triplesPattern", "triplesTerms"),
    }
)
_NAME = re.compile("[a-z][A-Za-z0-9]*")
_MEMBER = re.compile("[A-Za-z][A-Za-z0-9]*")


class ValueType(TypedLiteral, Generic[ExprT_co, SetT_co]):
    """The values of a datatype, and what queries can do with them.

    A subclass names the class of a property with one value in a query, a `LiteralExpr`, and that
    of one with several, a `LiteralSet`: `class Length(ValueType[LengthExpr,
    LiteralSet[LengthExpr]], datatype=unit.length)`. It is made of its text; `check()` can
    refuse one.
    """

    __slots__ = ()

    of_datatype: ClassVar[Node]
    #: How queries see a property with one value, and one with several.
    expression: ClassVar[Any]
    expression_set: ClassVar[Any]

    def __init_subclass__(cls, *, datatype: Node | None = None, **options: Any) -> None:
        super().__init_subclass__(**options)
        if datatype is not None:
            cls.of_datatype = datatype
        elif not hasattr(cls, "of_datatype"):
            raise ShapeError(f"{cls.__name__} needs its datatype: datatype=my_ontology.length")
        for base in getattr(cls, "__orig_bases__", ()):
            if get_origin(base) is ValueType:
                cls.expression, cls.expression_set = map(_class_of, get_args(base))
        if not hasattr(cls, "expression"):
            raise ShapeError(
                f"{cls.__name__} needs its classes in a query: ValueType[LengthExpr, "
                "LiteralSet[LengthExpr]]"
            )

    def __init__(self, text: str) -> None:
        super().__init__(text, self.of_datatype)
        self.check(text)

    @classmethod
    def check(cls, text: str) -> None:
        """Raises an error for a text that is no value of the datatype."""

    def __repr__(self) -> str:
        return f"{type(self).__name__}({self.text!r})"


def _class_of(argument: Any) -> Any:
    found = get_origin(argument) or argument
    if not isinstance(found, type):
        raise ShapeError(f"ValueType[...] takes the classes of a query, got {argument!r}")
    return found


@dataclass(frozen=True, slots=True)
class QueryFunction:
    """A function of an extension: its IRI, and IRIs that a store gets after the arguments of the
    query, such as a unit."""

    iri: Node | str
    trailing: tuple[Node | str, ...] = ()


class QueryExtension:
    """Functions, aggregates and types of values under one name, which stores list in `supports`.

    Making one registers it. One with a name that is there already takes its place.
    """

    __slots__ = ("aggregates", "functions", "name", "values")

    def __init__(
        self,
        name: str,
        *,
        functions: Mapping[str, Node | str | QueryFunction] | None = None,
        aggregates: Mapping[str, Node | str] | None = None,
        values: Iterable[type[ValueType[Any, Any]]] = (),
    ) -> None:
        self.name = name
        self.functions = {
            key: given if isinstance(given, QueryFunction) else QueryFunction(given)
            for key, given in (functions or {}).items()
        }
        self.aggregates = {key: QueryFunction(iri) for key, iri in (aggregates or {}).items()}
        self.values = tuple(values)
        self._check()
        _EXTENSIONS[name] = self

    def _check(self) -> None:
        name = self.name
        if not isinstance(name, str) or not _NAME.fullmatch(name):
            raise QueryError(
                f"the name of an extension has letters and digits, a lower-case letter first; "
                f"got {name!r}"
            )
        if name in CORE_FEATURES:
            raise QueryError(f"{name!r} is a feature of core and cannot be an extension")
        for key, function in (*self.functions.items(), *self.aggregates.items()):
            if not isinstance(key, str) or not _MEMBER.fullmatch(key):
                raise QueryError(f"{key!r} of the extension {name} is no name of a function")
            for iri in (function.iri, *function.trailing):
                if not is_absolute_iri(str(iri)):
                    raise QueryError(f"{name}.{key} needs an absolute IRI, got {str(iri)!r}")
        for key in self.functions.keys() & self.aggregates.keys():
            raise QueryError(f"{name}.{key} is a function and an aggregate; it can be one of them")
        for other in _EXTENSIONS.values():
            for value in self.values:
                if other.name != name and value.of_datatype in other.datatypes:
                    raise QueryError(
                        f"{value.of_datatype} is a datatype of the extension {other.name} already"
                    )

    @property
    def datatypes(self) -> frozenset[Node]:
        return frozenset(value.of_datatype for value in self.values)

    @refuses_deep
    def call(self, function: str, /, *args: object) -> Call:
        """A call of a function or an aggregate, for an expression class: `NumExpr(units.call(
        "inMetres", self))`."""
        from ._model import Call
        from .expressions import operand

        if function not in self.functions and function not in self.aggregates:
            raise QueryError(f"the extension {self.name} has no function {function!r}")
        return Call(f"{self.name}.{function}", tuple(map(operand, args)))

    def __repr__(self) -> str:
        return f"<QueryExtension {self.name}>"


_EXTENSIONS: dict[str, QueryExtension] = {}


def query_extensions() -> tuple[QueryExtension, ...]:
    """The extensions there are, by name."""
    return tuple(_EXTENSIONS[name] for name in sorted(_EXTENSIONS))


def extension_of(call: str) -> str | None:
    """The extension that the function of a call belongs to; of core none has a dot."""
    name, dot, _ = call.partition(".")
    return name if dot else None


def is_extension_aggregate(call: str) -> bool:
    name, _, function = call.partition(".")
    return name in _EXTENSIONS and function in _EXTENSIONS[name].aggregates


def value_of(text: str, datatype: Node) -> TypedLiteral:
    """A literal of a store as a value of its extension. A text that the extension refuses stays a
    plain literal, so that one malformed value does not fail a read."""
    for extension in _EXTENSIONS.values():
        for value in extension.values:
            if value.of_datatype == datatype:
                return read_as(value, text)
    return TypedLiteral(text, datatype)


def read_as(value: type[ValueType[Any, Any]], text: str) -> TypedLiteral:
    try:
        return value(text)
    except Exception:  # whatever the package raises for a text that it does not take
        return TypedLiteral(text, value.of_datatype)
