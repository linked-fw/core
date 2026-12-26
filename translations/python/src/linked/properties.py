"""Declaring the properties of a shape.

A property is an annotated class attribute: the annotation says how many values there are and of
which type; `literal_property()`, `object_property()` or `linked_property()` says which path holds
them and what else is known.
"""

from __future__ import annotations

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
    TypedDict,
    TypeVar,
    Union,
    Unpack,
    get_args,
    get_origin,
    overload,
)

from . import registry
from ._values import listed
from .errors import ShapeError, UnknownPropertyError
from .extensions import ValueType
from .literals import TypedLiteral
from .metadata import LIST_SHAPE, PropertyInfo, ShapeInfo, Term
from .nodes import Node
from .ontologies import shacl, xsd
from .paths import PathInput, path_key, to_path

if TYPE_CHECKING:
    from .expressions import (
        BoolExpr,
        DateExpr,
        ExpressionNode,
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
    ExprT = TypeVar("ExprT")
    SetT = TypeVar("SetT")

T_co = TypeVar("T_co", covariant=True)


class One(Generic[T_co]):
    """Annotates a property with at most one value: `name: One[str] = literal_property(...)`."""

    # In a query, `lambda p: p.name`, a property is an expression and type checkers see `p` as the
    # class; on an instance it is a value. These overloads exist for type checkers only.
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
        def __get__(self: One[ValueType[ExprT, Any]], instance: None, owner: type) -> ExprT: ...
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
            value: T_co | Node | Context | ExpressionNode | Unset | None,
        ) -> None: ...


class Many(Generic[T_co]):
    """Annotates a property with any number of values:
    `knows: Many[Person] = object_property(...)`."""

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
        def __get__(self: Many[ValueType[Any, SetT]], instance: None, owner: type) -> SetT: ...
        @overload
        def __get__(self, instance: None, owner: type) -> LiteralSet[TermExpr]: ...
        @overload
        def __get__(self, instance: object, owner: type) -> Sequence[T_co]: ...
        def __get__(self, instance: Any, owner: Any) -> Any: ...

        def __set__(
            self,
            instance: Any,
            value: Iterable[T_co | Node | Context | ExpressionNode | None]
            | T_co
            | Node
            | Context
            | ExpressionNode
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
            value: Iterable[T_co | Node | Context | ExpressionNode] | Unset | None,
        ) -> None: ...


@dataclass(frozen=True, slots=True)
class Options:
    """What was given to `literal_property()` and the like. `None` is "not given"."""

    path: PathInput | None = None
    label: str | None = None
    #: The kind of node a value is, by the function that declares the property.
    kind: Node | None = None
    disallowed: bool = False
    given: Mapping[str, Any] = field(default_factory=dict)


class Property:
    """The descriptor behind a property: an instance has its value, the class nothing to read."""

    def __init__(self, options: Options) -> None:
        self.options = options
        self.attribute = ""

    def __set_name__(self, owner: type, name: str) -> None:
        self.attribute = name

    @property
    def label(self) -> str:
        return self.options.label or label_of(self.attribute)

    def __get__(self, instance: Shape | None, owner: type[Shape]) -> Any:
        if instance is None:
            raise AttributeError(self.attribute)  # the class explains
        if self.label not in instance._values and instance._read is not None:
            raise UnknownPropertyError(
                f"{self.attribute} was not read of this {owner.__name__}; add it to the fields: "
                f".select(lambda p: [p.{self.attribute}, ...])"
            )
        value = instance._values.get(self.label)
        if value is None and instance._read is not None and self._has_many(owner):
            raise UnknownPropertyError(
                f"what {self.attribute} holds now is not known: the store does not say it after "
                f"change() or a computed value; read this {owner.__name__} again. What change() "
                f"added and removed is in [{self.label!r}]"
            )
        return value

    def _has_many(self, owner: type[Shape]) -> bool:
        prop = owner.__shape__.find(self.label)
        return prop is not None and (prop.is_list or not prop.is_single)

    def __set__(self, instance: Shape, value: Any) -> None:
        # An iterator can be read once, and a description can be used in several queries.
        # Of a list it has its own copy.
        if isinstance(value, Iterator):
            value = tuple(value)
        instance._values[self.label] = value.copy() if isinstance(value, list) else value


class PropertyOptions(TypedDict, total=False):
    """What can be said of any property."""

    #: The name on the wire; it is the attribute's name in camelCase unless given.
    label: str
    name: str
    description: str
    #: `min_count=1`.
    required: bool
    min_count: int
    max_count: int
    node_kind: Node | Sequence[Node]
    #: The only values that are allowed.
    in_: Iterable[Term]
    equals: Node
    disjoint: Node
    has_value: Term
    default_value: Term | date | datetime
    #: The path of the values to sort them by.
    sort_by: PathInput
    order: float
    group: Node
    display_rank: float
    display_hidden: bool
    deactivated: bool


class LiteralOptions(PropertyOptions, total=False):
    """What can be said of a property with literal values."""

    datatype: Node
    min_length: int
    max_length: int
    #: The text of a JavaScript regular expression, and its flags.
    pattern: str
    pattern_flags: str
    #: The languages a text may have, such as `["nl", "en-GB"]`.
    language_in: Iterable[str]
    #: At most one text per language.
    unique_lang: bool
    min_inclusive: float
    max_inclusive: float
    min_exclusive: float
    max_exclusive: float
    less_than: Node
    less_than_or_equals: Node


class ObjectOptions(PropertyOptions, total=False):
    """What can be said of a property that leads to other nodes."""

    #: The RDF class of the values.
    class_: Node
    #: The shape of the values, when the annotation does not say it.
    shape: type[Shape]
    #: The values belong to their subject: they are deleted with it.
    contains: bool


class LinkedOptions(LiteralOptions, ObjectOptions, total=False):
    """What can be said of a property whose values may be literals and nodes."""


def literal_property(path: PathInput | None = None, **options: Unpack[LiteralOptions]) -> Any:
    """Declares a property with literal values: `name: One[str] = literal_property(path=...)`.

    `path` is a term (`schema.name`), an IRI, a prefixed name, a SPARQL property path or a list of
    steps. Leave it out only when redeclaring an inherited property. The options are the SHACL
    constraints of the same name, see `LiteralOptions`.
    """
    return _declared(path, options, LiteralOptions, shacl.Literal)


def object_property(path: PathInput | None = None, **options: Unpack[ObjectOptions]) -> Any:
    """Declares a property that leads to other nodes:
    `knows: Many[Person] = object_property(path=...)`.

    The annotation names the shape of the nodes, or is `Node`. For `path` see `literal_property`,
    for the options `ObjectOptions`.
    """
    return _declared(path, options, ObjectOptions, shacl.IRI)


def linked_property(path: PathInput | None = None, **options: Unpack[LinkedOptions]) -> Any:
    """Declares a property whose values may be literals and nodes, or are of an unknown kind:
    `about: One[Node | str] = linked_property(...)`. It takes the options of both others."""
    return _declared(path, options, LinkedOptions, None)


def _declared(
    path: PathInput | None, options: Mapping[str, Any], known: Any, kind: Node | None
) -> Property:
    unknown = options.keys() - known.__optional_keys__
    if unknown:
        what = {shacl.Literal: "literal_property", shacl.IRI: "object_property"}
        raise ShapeError(
            f"{what.get(kind or shacl.Shape, 'linked_property')}() has no option "
            f"{min(unknown)!r}; it has "
            f"{', '.join(sorted(known.__optional_keys__))}"
        )
    given = {name: value for name, value in options.items() if value is not None}
    label = given.pop("label", None)
    if given.pop("required", False):
        given["min_count"] = 1
    if "node_kind" in given:
        given["node_kind"] = _node_kind(given["node_kind"])
    if "in_" in given:
        given["in_"] = listed(given["in_"])
    terms = (*given.get("in_", ()), given.get("has_value"), given.get("default_value"))
    if any(isinstance(term, TypedLiteral) for term in terms):
        raise ShapeError(
            "in_, has_value and default_value take texts, numbers, booleans and nodes; a shape "
            "cannot hold a typed literal"
        )
    if "language_in" in given:
        given["language_in"] = listed(given["language_in"])
    if "sort_by" in given:
        given["sort_by"] = to_path(given["sort_by"])
    given.update(_pattern(given.pop("pattern", None), given.pop("pattern_flags", None)))
    return Property(Options(path, label, kind, given=given))


def disallowed() -> Any:
    """Forbids an inherited property on this shape: `legacy_id = disallowed()`. It takes no value
    then, neither here nor on the shapes that extend this one."""
    return Property(Options(disallowed=True))


_MIXED_KINDS: dict[frozenset[Node | None], Node] = {
    frozenset({shacl.BlankNode, shacl.IRI}): shacl.BlankNodeOrIRI,
    frozenset({shacl.Literal, shacl.IRI}): shacl.IRIOrLiteral,
    frozenset({shacl.Literal, shacl.BlankNode}): shacl.BlankNodeOrLiteral,
}


#: What is left of a property that asks for a value, when it may have none.
_WITHOUT_A_VALUE: dict[str, Any] = {
    "deactivated": False,
    "min_count": None,
    "has_value": None,
    "equals": None,
}


def _node_kind(kind: Node | Sequence[Node]) -> Node:
    if isinstance(kind, Node):
        return kind
    return _MIXED_KINDS.get(frozenset(kind), kind[0])


#: Those of JavaScript, in its order.
_PATTERN_FLAGS = "dgimsuvy"


def _pattern(pattern: str | None, flags: str | None) -> dict[str, str]:
    if pattern is None:
        return {}
    if not isinstance(pattern, str):
        raise ShapeError(
            f"a pattern is the text of a JavaScript regular expression, got {pattern!r}, which "
            'can mean something else there; write pattern=r"^[a-z]+$", pattern_flags="i"'
        )
    flags = flags or ""
    if set(flags) - set(_PATTERN_FLAGS) or len(set(flags)) != len(flags):
        raise ShapeError(
            f"the flags of a pattern are some of {_PATTERN_FLAGS!r}, each once, got {flags!r}"
        )
    return {"pattern": pattern, "pattern_flags": "".join(sorted(flags))}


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
    def is_open(self) -> bool:
        """Whether the annotation says nothing of the type."""
        return any(member in (Any, object) for member in self.value_types)

    @property
    def value_type(self) -> type:
        of = self.value_types[0] if len(self.value_types) == 1 else None
        return of if isinstance(of, type) else object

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


def _python_type(declared: Declared, datatype: Node | None) -> type:
    """What one value is read as. Of a mix of numbers, the one of the datatype, or `float`."""
    types = declared.value_types
    if len(types) == 1 or not set(types) <= {int, float, Decimal}:
        return declared.value_type
    return next((type_ for type_ in types if _DATATYPES[type_] == datatype), float)


def _datatype_of(value_type: type) -> Node | None:
    if issubclass(value_type, ValueType):
        return value_type.of_datatype
    return _DATATYPES.get(value_type)


def _is_value_type(value_type: object) -> bool:
    return value_type in (Any, object) or _kind_of(value_type) is not None


def _kind_of(value_type: object) -> Node | None:
    from .shape import Shape

    if isinstance(value_type, type) and issubclass(value_type, (Shape, Node)):
        return shacl.IRI
    if isinstance(value_type, type) and issubclass(value_type, TypedLiteral):
        return shacl.Literal
    return shacl.Literal if value_type is str or value_type in _DATATYPES else None


def property_info(
    owner: ShapeInfo, property_: Property, declared: Declared, inherited: PropertyInfo | None
) -> PropertyInfo:
    """The metadata of one declaration on the shape `owner`, which may narrow an inherited one."""
    label, options = property_.label, property_.options
    _check_label(owner, label)
    if inherited is not None:
        _refuse(owner, label, _other_type(declared, inherited))
        if inherited.declared and declared.is_open:
            # It leaves the type open, which is that of the shape above then.
            declared = replace(inherited.declared, count=declared.count, choices=())
    if options.disallowed:
        if inherited is None:
            raise ShapeError(f"{owner.name}.{label} is disallowed but no parent shape has it")
        # One that was switched off is active again, or nothing would be disallowed.
        needs = _WITHOUT_A_VALUE if inherited.deactivated else {}
        info = replace(
            inherited, id=f"{owner.id}.{label}", max_count=0, attribute=property_.attribute, **needs
        )
        _refuse(owner, label, _conflict(owner, info))
        return info
    unknown = [member for member in declared.value_types if not _is_value_type(member)]
    if unknown:
        raise ShapeError(
            f"{owner.name}.{label} cannot have values of the type {unknown[0]!r}; use str, bool, "
            "int, float, Decimal, date, datetime, TypedLiteral, Node, a shape or Any"
        )
    given = dict(options.given)
    if declared.count is One and (given.get("max_count") or 0) > 1:
        raise ShapeError(f"{owner.name}.{label} is One, which is one value at most; use Many")
    if declared.choices:
        given.setdefault("in_", declared.choices)
    _check_function(owner, label, options.kind, declared)
    shape, owned = given.pop("shape", None), given.pop("contains", None)
    if options.path is not None:
        path = to_path(options.path)
    elif inherited is not None:
        path = inherited.path
    else:
        raise ShapeError(f"{owner.name}.{label} needs a path: literal_property(path=schema.name)")

    stated = [name for name in _NOT_ON_LISTS if name in options.given]
    is_list = declared.count is Ordered
    if (is_list or (inherited and inherited.is_list)) and stated:
        raise ShapeError(
            f"{owner.name}.{label} is a list and cannot state {', '.join(stated)}: "
            "its value is one list it owns, and its members are literals or nodes"
        )
    if owned and not (shape or declared.shape):
        raise ShapeError(
            f"{owner.name}.{label} contains its values and needs their shape: Many[TheShape]"
        )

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
        inferred = _datatype_of(declared.value_type)
        if (
            issubclass(declared.value_type, ValueType)
            and given.get("datatype", inferred) != inferred
        ):
            raise ShapeError(
                f"{owner.name}.{label} has {declared.value_type.__name__} values, whose datatype "
                f"is {inferred}"
            )
        if inferred and not (inherited and inherited.datatype):
            given.setdefault("datatype", inferred)
        if inherited is None:
            given.setdefault("node_kind", declared.node_kind or options.kind)
    info = PropertyInfo(
        id=f"{owner.id}.{label}",
        label=label,
        path=path,
        attribute=property_.attribute,
        declared=declared,
        python_type=_python_type(declared, given.get("datatype")),
        **{**given, **kind},
    )
    if inherited is None:
        return info
    return _narrowed(owner, info, inherited, owned)


_NOT_ON_LISTS = ("shape", "class_", "datatype", "node_kind", "contains", "max_count")


def _check_function(owner: ShapeInfo, label: str, kind: Node | None, declared: Declared) -> None:
    """The function that declares a property and its annotation say the same of its values."""
    says = declared.node_kind
    if kind is None or says == kind or (says is None and Any in declared.value_types):
        return
    use = {shacl.Literal: "literal_property()", shacl.IRI: "object_property()"}
    right = use.get(says or shacl.Shape, "linked_property()")
    raise ShapeError(
        f"{owner.name}.{label} has the wrong kind of values for {use[kind]}; use {right}"
    )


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
    _refuse(owner, info.label, _widening(override, inherited) or _conflict(owner, override))
    return override


def _refuse(owner: ShapeInfo, label: str, problem: str | None) -> None:
    if problem:
        raise ShapeError(f"{owner.name}.{label} overrides an inherited property: {problem}")


def problem_in_data(owner: ShapeInfo, prop: PropertyInfo, inherited: PropertyInfo) -> str | None:
    """What is wrong with an override in a shape that is given as data, which is kept anyway. What
    the data leaves out is not wrong."""
    shapes = (prop.value_shape, inherited.value_shape)
    shapes_known = all(shape and registry.is_known(shape) for shape in shapes)
    left_out: dict[str, Any] = {
        "path": inherited.path,
        "min_count": inherited.min_count if prop.min_count is None else prop.min_count,
        "contains": prop.contains or inherited.contains,
        "is_list": prop.is_list or inherited.is_list,
        "list_member_kind": prop.list_member_kind or inherited.list_member_kind,
        "value_shape": prop.value_shape if shapes_known else None,
    }
    return _widening(replace(prop, **left_out), inherited) or _conflict(owner, prop)


def _conflict(owner: ShapeInfo, override: PropertyInfo) -> str | None:
    """The counts that no node can meet beside those of a shape above. All of them are looked at:
    the nearest may only have inherited its count."""
    above = [
        (shape.name, own)
        for shape in list(owner.lineage())[1:]
        for own in shape.properties
        if own.label == override.label and not own.deactivated
    ]
    fewest, most = override.min_count or 0, override.max_count
    # The furthest one tells where the count was stated.
    for name, own in reversed(above):
        if most is not None and (own.min_count or 0) > most:
            what = "make it optional" if most == 0 else "lower its min_count"
            return (
                f"max_count {most} is below the min_count {own.min_count} of {name}, which "
                f"requires it; {what} in {name}, or do not extend {name}"
            )
        if own.max_count is not None and fewest > own.max_count:
            what = "allow it" if own.max_count == 0 else "raise its max_count"
            return (
                f"min_count {fewest} is above the max_count {own.max_count} of {name}; "
                f"{what} in {name}, or do not extend {name}"
            )
    return None


_ATOMIC_KINDS: dict[Node | None, frozenset[Node | None]] = {
    **{single: frozenset({single}) for single in (shacl.BlankNode, shacl.IRI, shacl.Literal)},
    **{mixed: parts for parts, mixed in _MIXED_KINDS.items()},
}


def _other_type(declared: Declared, inherited: PropertyInfo) -> str | None:
    """What the annotation of an override allows that the one above it does not."""
    base = inherited.declared
    if base is None or declared.is_open:
        return _more_values(declared, base)
    for of in declared.value_types:
        if not any(_is_within(of, one) for one in base.value_types):
            types = " | ".join(map(_name_of, base.value_types))
            return f"its type is {types}, and {_name_of(of)} is another one"
        # An open type can have a datatype beside it.
        datatype = _datatype_of(of) if isinstance(of, type) else None
        if (
            base.is_open
            and inherited.datatype in _DATATYPES.values()
            and datatype != inherited.datatype
        ):
            return f"its datatype is {inherited.datatype}, and {_name_of(of)} is another type"
    return _more_values(declared, base)


def _more_values(declared: Declared, base: Declared | None) -> str | None:
    if base and base.count is One and declared.count is Many:
        return "it is One, and cannot become one that is Many"
    return None


def _is_within(of: Any, base: Any) -> bool:
    from .shape import Shape

    if base in (Any, object, of):
        return True
    if not (isinstance(of, type) and isinstance(base, type)):
        return False
    if issubclass(of, Shape):  # which shape it is, `_widening` compares
        return issubclass(base, (Shape, Node))
    return issubclass(base, TypedLiteral) and issubclass(of, base)


def _name_of(value_type: Any) -> str:
    return getattr(value_type, "__name__", str(value_type))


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
        return "contains=False is not possible, the inherited property contains its values"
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
