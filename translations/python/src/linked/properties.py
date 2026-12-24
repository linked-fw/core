"""Declaring the properties of a shape.

A property is an annotated class attribute: the annotation says how many values there are and
of which type, `prop()` says which path holds them and what else is known.
"""

from __future__ import annotations

import warnings
from collections.abc import Iterable, Iterator, Mapping, Sequence
from dataclasses import dataclass, field, replace
from datetime import date, datetime
from decimal import Decimal
from types import NoneType, UnionType
from typing import (
    TYPE_CHECKING,
    Any,
    Generic,
    Literal,
    TypeVar,
    Union,
    get_args,
    get_origin,
    overload,
)

from . import registry
from ._values import listed
from .errors import ShapeError
from .metadata import LIST_SHAPE, PropertyInfo, ShapeInfo, Term
from .nodes import Node, sh, xsd
from .paths import PathInput, path_key, to_path

if TYPE_CHECKING:
    from .expressions import (
        BoolExpr,
        DateExpr,
        Expr,
        ListExpr,
        LiteralSet,
        NumExpr,
        StrExpr,
        TermExpr,
    )
    from .mutations import Change, Unset
    from .query_context import Context
    from .shape import Shape

    ShapeT = TypeVar("ShapeT", bound=Shape)

T_co = TypeVar("T_co", covariant=True)


class One(Generic[T_co]):
    """Annotates a property with at most one value: `name: One[str] = prop("ex:name")`."""

    # On the class a property is an expression, on an instance it is a value. These overloads
    # exist for type checkers only; at run time `prop()` makes the descriptor.
    if TYPE_CHECKING:

        @overload
        def __get__(self: One[bool], instance: None, owner: type) -> BoolExpr: ...
        @overload
        def __get__(self: One[str], instance: None, owner: type) -> StrExpr: ...
        @overload
        def __get__(self: One[int | float | Decimal], instance: None, owner: type) -> NumExpr: ...
        @overload
        def __get__(self: One[date], instance: None, owner: type) -> DateExpr: ...
        @overload
        def __get__(self: One[ShapeT], instance: None, owner: type) -> type[ShapeT]: ...
        @overload
        def __get__(self: One[Node], instance: None, owner: type) -> type[Shape]: ...
        @overload
        def __get__(self, instance: None, owner: type) -> TermExpr: ...
        @overload
        def __get__(self, instance: object, owner: type) -> T_co | None: ...
        def __get__(self, instance: Any, owner: Any) -> Any: ...

        def __set__(
            self,
            instance: Any,
            value: T_co | Node | Context | Expr | Unset | None,
        ) -> None: ...


class Many(Generic[T_co]):
    """Annotates a property with any number of values: `friends: Many[Person] = prop(...)`."""

    if TYPE_CHECKING:

        @overload
        def __get__(self: Many[ShapeT], instance: None, owner: type) -> type[ShapeT]: ...
        @overload
        def __get__(self: Many[Node], instance: None, owner: type) -> type[Shape]: ...
        @overload
        def __get__(self: Many[bool], instance: None, owner: type) -> LiteralSet[BoolExpr]: ...
        @overload
        def __get__(self: Many[str], instance: None, owner: type) -> LiteralSet[StrExpr]: ...
        @overload
        def __get__(
            self: Many[int | float | Decimal], instance: None, owner: type
        ) -> LiteralSet[NumExpr]: ...
        @overload
        def __get__(self: Many[date], instance: None, owner: type) -> LiteralSet[DateExpr]: ...
        @overload
        def __get__(self, instance: None, owner: type) -> LiteralSet[TermExpr]: ...
        @overload
        def __get__(self, instance: object, owner: type) -> Sequence[T_co]: ...
        def __get__(self, instance: Any, owner: Any) -> Any: ...

        def __set__(
            self,
            instance: Any,
            value: Iterable[T_co | Node | Context | Expr | None]
            | T_co
            | Node
            | Context
            | Expr
            | Change
            | Unset
            | None,
        ) -> None: ...


class Ordered(Generic[T_co]):
    """Annotates a property whose values are one list, kept in order (an `rdf:List`)."""

    if TYPE_CHECKING:

        @overload
        def __get__(self, instance: None, owner: type) -> ListExpr: ...
        @overload
        def __get__(self, instance: object, owner: type) -> Sequence[T_co]: ...
        def __get__(self, instance: Any, owner: Any) -> Any: ...

        def __set__(
            self,
            instance: Any,
            value: Iterable[T_co | Node | Context | Expr] | Unset | None,
        ) -> None: ...


@dataclass(frozen=True, slots=True)
class Options:
    """What was given to `prop()`. `None` is "not given"."""

    path: PathInput | None = None
    label: str | None = None
    disallowed: bool = False
    given: Mapping[str, Any] = field(default_factory=dict)


class Property:
    """The descriptor behind a property: a query expression on the class, a value on instances."""

    def __init__(self, options: Options) -> None:
        self.options = options
        self.attribute = ""

    def __set_name__(self, owner: type, name: str) -> None:
        self.attribute = name

    @property
    def label(self) -> str:
        return self.options.label or label_of(self.attribute)

    @overload
    def __get__(self, instance: None, owner: type[Shape]) -> Expr: ...
    @overload
    def __get__(self, instance: Shape, owner: type[Shape]) -> Any: ...
    def __get__(self, instance: Shape | None, owner: type[Shape]) -> Any:
        if instance is not None:
            return instance._values.get(self.label)
        from .relations import property_expression

        return property_expression(owner.__shape__, self.label)

    def __set__(self, instance: Shape, value: Any) -> None:
        # An iterator can be read once, and a description can be used in several queries.
        # Of a list it has its own copy.
        if isinstance(value, Iterator):
            value = tuple(value)
        instance._values[self.label] = value.copy() if isinstance(value, list) else value


def prop(
    path: PathInput | None = None,
    *,
    label: str | None = None,
    name: str | None = None,
    description: str | None = None,
    required: bool | None = None,
    min_count: int | None = None,
    max_count: int | None = None,
    datatype: Node | None = None,
    node_kind: Node | Sequence[Node] | None = None,
    class_: Node | None = None,
    shape: type[Shape] | None = None,
    owned: bool | None = None,
    in_: Iterable[Term] | None = None,
    equals: Node | None = None,
    disjoint: Node | None = None,
    less_than: Node | None = None,
    less_than_or_equals: Node | None = None,
    has_value: Term | None = None,
    min_inclusive: float | None = None,
    max_inclusive: float | None = None,
    min_exclusive: float | None = None,
    max_exclusive: float | None = None,
    min_length: int | None = None,
    max_length: int | None = None,
    pattern: str | None = None,
    pattern_flags: str | None = None,
    default: Term | date | datetime | None = None,
    sort_by: PathInput | None = None,
    order: float | None = None,
    group: Node | None = None,
    display_rank: float | None = None,
    display_hidden: bool | None = None,
    deactivated: bool | None = None,
) -> Any:
    """Declares a property.

    `path` is a node (`ex.name`), an IRI, a prefixed name, a SPARQL property path or a list of
    steps. Leave it out only when redeclaring an inherited property. The other options are the
    SHACL constraints of the same name, with these differences:

    - `label` is the name on the wire; it is the attribute's name in camelCase unless given.
    - `required` is `min_count=1`.
    - `class_` is the RDF class of the values, `shape` their shape when the annotation does not
      say it.
    - `owned` values belong to their subject: they are deleted with it.
    - `pattern` is the text of a JavaScript regular expression, `pattern_flags` its flags.
    """
    given = {
        "name": name,
        "description": description,
        "min_count": 1 if required else min_count,
        "max_count": max_count,
        "datatype": datatype,
        "node_kind": _node_kind(node_kind),
        "class_": class_,
        "shape": shape,
        "owned": owned,
        "in_": None if in_ is None else listed(in_),
        "equals": equals,
        "disjoint": disjoint,
        "less_than": less_than,
        "less_than_or_equals": less_than_or_equals,
        "has_value": has_value,
        "min_inclusive": min_inclusive,
        "max_inclusive": max_inclusive,
        "min_exclusive": min_exclusive,
        "max_exclusive": max_exclusive,
        "min_length": min_length,
        "max_length": max_length,
        **_pattern(pattern, pattern_flags),
        "default": default,
        "sort_by": None if sort_by is None else to_path(sort_by),
        "order": order,
        "group": group,
        "display_rank": display_rank,
        "display_hidden": display_hidden,
        "deactivated": deactivated,
    }
    stated = {key: value for key, value in given.items() if value is not None}
    return Property(Options(path=path, label=label, given=stated))


def disallowed() -> Any:
    """Forbids an inherited property on this shape: `legacy_id = disallowed()`.

    Core leaves the property as it is unless its last declaration gives a number of values
    (`One[...]` or `max_count`), and so does this, with a warning."""
    return Property(Options(disallowed=True))


_MIXED_KINDS: dict[frozenset[Node | None], Node] = {
    frozenset({sh.BlankNode, sh.IRI}): sh.BlankNodeOrIRI,
    frozenset({sh.Literal, sh.IRI}): sh.IRIOrLiteral,
    frozenset({sh.Literal, sh.BlankNode}): sh.BlankNodeOrLiteral,
}


def _node_kind(kind: Node | Sequence[Node] | None) -> Node | None:
    if kind is None or isinstance(kind, Node):
        return kind
    return _MIXED_KINDS.get(frozenset(kind), kind[0])


def _pattern(pattern: str | None, flags: str | None) -> dict[str, str]:
    if pattern is None:
        return {}
    if not isinstance(pattern, str):
        raise ShapeError(
            f"a pattern is the text of a JavaScript regular expression, got {pattern!r}, which "
            'can mean something else there; write pattern=r"^[a-z]+$", pattern_flags="i"'
        )
    return {"pattern": pattern, "pattern_flags": flags or ""}


def label_of(attribute: str) -> str:
    """The wire name of an attribute: camelCase, without the `_` that avoids a taken name."""
    first, *rest = attribute.rstrip("_").split("_")
    return first + "".join(word[:1].upper() + word[1:] for word in rest)


# --- from declaration to metadata -----------------------------------------------------------

_DATATYPES: dict[type, Node] = {
    bool: xsd.boolean,
    int: xsd.integer,
    float: xsd.double,
    Decimal: xsd.decimal,
    datetime: xsd.dateTime,
    date: xsd.date,
}


@dataclass(frozen=True, slots=True)
class Declared:
    """What an annotation says: how many values, and of which type."""

    count: type  # One, Many or Ordered
    of: Any
    #: The values of a `Literal[...]`.
    choices: tuple[Any, ...] = ()

    @classmethod
    def read(cls, annotation: object) -> Declared | None:
        origin = get_origin(annotation) or annotation
        if origin not in (One, Many, Ordered):
            return None
        (of,) = get_args(annotation) or (Any,)
        if get_origin(of) is Literal:
            choices = get_args(of)
            return cls(origin, type(choices[0]), choices)
        return cls(origin, of)

    @property
    def value_types(self) -> tuple[Any, ...]:
        """The types of the values; more than one for a union."""
        is_union = get_origin(self.of) in (Union, UnionType)
        members = get_args(self.of) if is_union else (self.of,)
        return tuple(member for member in members if member is not NoneType)

    @property
    def value_type(self) -> type:
        of = self.value_types[0] if len(self.value_types) == 1 else None
        return of if isinstance(of, type) else object

    @property
    def python_type(self) -> type:
        """What kind of expression the property is; `float` for a mix of numbers."""
        is_number = set(self.value_types) <= {int, float, Decimal}
        return float if is_number else self.value_type

    @property
    def shape(self) -> type[Shape] | None:
        """The shape of the values, when the annotation names one."""
        from .shape import Shape

        return self.value_type if issubclass(self.value_type, Shape) else None

    @property
    def node_kind(self) -> Node | None:
        kinds = {_kind_of(member) for member in self.value_types}
        if len(kinds) == 1:
            return kinds.pop()
        return _MIXED_KINDS.get(frozenset(kinds))


def _is_value_type(value_type: object) -> bool:
    return value_type in (Any, object) or _kind_of(value_type) is not None


def _kind_of(value_type: object) -> Node | None:
    from .shape import Shape

    if isinstance(value_type, type) and issubclass(value_type, (Shape, Node)):
        return sh.IRI
    return sh.Literal if value_type is str or value_type in _DATATYPES else None


def property_info(
    owner: ShapeInfo, property_: Property, declared: Declared, inherited: PropertyInfo | None
) -> PropertyInfo:
    """The metadata of one declaration on the shape `owner`, which may narrow an inherited one."""
    label, options = property_.label, property_.options
    _check_label(owner, label)
    if options.disallowed:
        if inherited is None:
            raise ShapeError(f"{owner.name}.{label} is disallowed but no parent shape has it")
        if not (inherited.states_max_count or inherited.max_count == 0):
            warnings.warn(
                f"{owner.name}.{label} stays allowed: core only disallows a property whose last "
                "declaration gives a max_count",
                stacklevel=7,  # the class statement
            )
        return replace(
            inherited,
            id=f"{owner.id}.{label}",
            max_count=0 if inherited.states_max_count else inherited.max_count,
            attribute=property_.attribute,
        )
    unknown = [member for member in declared.value_types if not _is_value_type(member)]
    if unknown:
        raise ShapeError(
            f"{owner.name}.{label} cannot have values of the type {unknown[0]!r}; use str, bool, "
            "int, float, Decimal, date, datetime, Node, a shape or Any"
        )
    given = dict(options.given)
    if declared.count is One and (given.get("max_count") or 0) > 1:
        raise ShapeError(f"{owner.name}.{label} is One, which is one value at most; use Many")
    if declared.choices:
        given.setdefault("in_", declared.choices)
    shape, owned = given.pop("shape", None), given.pop("owned", None)
    if options.path is not None:
        path = to_path(options.path)
    elif inherited is not None:
        path = inherited.path
    else:
        raise ShapeError(f"{owner.name}.{label} needs a path: prop(ex.name) or prop('ex:name')")

    stated = [name for name in _NOT_ON_LISTS if name in options.given]
    is_list = declared.count is Ordered
    if (is_list or (inherited and inherited.is_list)) and stated:
        raise ShapeError(
            f"{owner.name}.{label} is a list and cannot state {', '.join(stated)}: "
            "its value is one list it owns, and its members are literals or nodes"
        )
    if owned and not (shape or declared.shape):
        raise ShapeError(f"{owner.name}.{label} is owned and needs a shape: Many[TheShape]")

    if is_list:
        kind: dict[str, Any] = {
            "is_list": True,
            "list_member_kind": None if len(declared.value_types) > 1 else declared.node_kind,
            "max_count": 1,
            "contains": True,
            "value_shape": LIST_SHAPE,
        }
    else:
        if declared.count is One:
            given.setdefault("max_count", 1)
        target = shape or declared.shape
        kind = {
            "value_shape": target.__iri__ if target else None,
            "contains": bool(owned),
        }
        inferred = _DATATYPES.get(declared.value_type)
        if inferred and not (inherited and inherited.datatype):
            given.setdefault("datatype", inferred)
        if inherited is None:
            given.setdefault("node_kind", declared.node_kind)
    info = PropertyInfo(
        id=f"{owner.id}.{label}",
        label=label,
        path=path,
        states_max_count=not is_list and given.get("max_count") is not None,
        attribute=property_.attribute,
        python_type=declared.python_type,
        **{**given, **kind},
    )
    if inherited is None:
        return info
    return _narrowed(owner, info, inherited, owned)


_NOT_ON_LISTS = ("shape", "class_", "datatype", "node_kind", "owned", "max_count")


def _check_label(owner: ShapeInfo, label: str) -> None:
    if label in ("and", "or", "not") or label.startswith("$") or "." in label or not label:
        raise ShapeError(
            f"{owner.name}: {label!r} cannot be the label of a property, the wire format uses it; "
            "give another with `label=`"
        )


def _narrowed(
    owner: ShapeInfo, info: PropertyInfo, inherited: PropertyInfo, owned: bool | None
) -> PropertyInfo:
    """An override takes what it leaves out from the inherited property, and may only narrow it."""
    taken: dict[str, Any] = {
        name: getattr(inherited, name)
        for name in ("min_count", "max_count", "node_kind", "deactivated")
        if getattr(info, name) is None
    }
    if not (info.datatype or info.class_ or info.value_shape):
        taken["datatype"] = inherited.datatype
    datatype = info.datatype or taken.get("datatype")
    if not (info.class_ or datatype):
        taken["class_"] = inherited.class_
    if not (info.value_shape or datatype):
        taken["value_shape"] = inherited.value_shape
    if owned is None and inherited.contains:
        taken["contains"] = True
    if info.is_list and info.list_member_kind is None:
        taken["list_member_kind"] = inherited.list_member_kind
    override = replace(info, **taken)
    problem = _widening(override, inherited)
    if problem:
        raise ShapeError(f"{owner.name}.{info.label} overrides an inherited property: {problem}")
    return override


_ATOMIC_KINDS: dict[Node | None, frozenset[Node | None]] = {
    **{single: frozenset({single}) for single in (sh.BlankNode, sh.IRI, sh.Literal)},
    **{mixed: parts for parts, mixed in _MIXED_KINDS.items()},
}


def _widening(override: PropertyInfo, base: PropertyInfo) -> str | None:
    """What an override allows that the inherited property does not."""
    if base.min_count is not None and (override.min_count or 0) < base.min_count:
        return f"min_count cannot be lowered ({base.min_count} to {override.min_count})"
    if (
        base.max_count is not None
        and override.max_count is not None
        and override.max_count > base.max_count
    ):
        return f"max_count cannot be raised ({base.max_count} to {override.max_count})"
    if base.node_kind and override.node_kind:
        kinds = _ATOMIC_KINDS.get(override.node_kind, frozenset())
        if not kinds <= _ATOMIC_KINDS.get(base.node_kind, frozenset()):
            return f"node_kind cannot be widened ({base.node_kind} to {override.node_kind})"
    if base.datatype and override.datatype and base.datatype != override.datatype:
        return f"datatype cannot change ({base.datatype} to {override.datatype})"
    if (
        base.value_shape
        and override.value_shape
        and not registry.is_sub_shape(override.value_shape, base.value_shape)
    ):
        return f"the shape {override.value_shape} is not {base.value_shape} or a sub-shape of it"
    if base.contains and not override.contains:
        return "owned=False is not possible, the inherited property owns its values"
    if base.is_list != override.is_list:
        return "a list stays a list, and no other property can become one"
    if base.list_member_kind and override.list_member_kind != base.list_member_kind:
        return "the members of the list cannot change kind"
    if override.deactivated and not base.deactivated:
        return "it cannot be deactivated, its constraints still apply"
    if path_key(override.path) != path_key(base.path):
        return "the path cannot change"
    return None


def check_new_label(owner: ShapeInfo, info: PropertyInfo) -> None:
    """A path that is inherited under one label cannot be declared again under another."""
    ancestors = list(owner.lineage())[1:]
    for ancestor in ancestors:
        for other in ancestor.properties:
            if path_key(other.path) == path_key(info.path):
                raise ShapeError(
                    f"{owner.name}.{info.label} has the path of the inherited property "
                    f"{other.label!r}; redeclare it under that name"
                )
