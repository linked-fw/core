"""The nodes of a query: `p` in `lambda p: ...`, and what its relations lead to.

`p.friends` has the properties of its members (`p.friends.name`) and the methods here. Type
checkers see `p` and `p.friends` as the class `Person`, so these methods are declared on the class
of shape classes as well, see `shape.ShapeMeta`.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from copy import copy
from dataclasses import replace
from datetime import date
from decimal import Decimal
from difflib import get_close_matches
from typing import TYPE_CHECKING, Any, NoReturn, TypeAlias

from . import _model as m
from . import registry
from .errors import QueryError, UnknownPropertyError
from .expressions import (
    BoolExpr,
    Condition,
    DateExpr,
    EndOfPath,
    ListExpr,
    LiteralExpr,
    LiteralSet,
    NodeExpr,
    NumExpr,
    Predicate,
    Quantifier,
    StrExpr,
    TermExpr,
    condition_model,
    condition_on,
    filter_on,
    filtered,
    operand,
    size_of,
)
from .extensions import ValueType
from .metadata import ROOT_SHAPE, TYPES, PropertyInfo, ShapeInfo

if TYPE_CHECKING:
    from .select import Preloadable, Select
    from .shape import Shape

#: A function from the member to a condition on it.
MemberCondition: TypeAlias = "Callable[[Any], Predicate]"


def _exists(member: Any) -> Condition:
    return Condition(m.Call("BOUND", (operand(member),)))


class Relation(EndOfPath):
    """The node that is read, or the nodes a relation leads to."""

    __slots__ = ("_filter", "_path", "_shared")

    def __init__(self, path: m.Path, filter_: m.Filter | None = None) -> None:
        self._path = path
        self._filter = filter_
        self._shared: str | None = None

    def __repr__(self) -> str:
        return f"<Relation {self._path}>"

    def __getattr__(self, name: str) -> Any:
        if name.startswith("__"):
            raise AttributeError(name)
        return self._property(registry.shape_info(self._path.member_shape), name)

    def _property(self, member: ShapeInfo, name: str) -> object:
        prop = member.by_attribute.get(name)
        if prop is None:
            raise unknown_property(member, name)
        return expression_for(self._child(prop), self._filter)

    def _child(self, prop: PropertyInfo) -> m.Path:
        if self._shared:
            raise QueryError(
                f"{self._path.in_python()} has the name {self._shared!r} for its end, and "
                f".{prop.attribute or prop.label} goes on from it; read that with .select()"
            )
        return self._path.child(prop)

    def __bool__(self) -> NoReturn:
        raise QueryError(
            "a relation has no truth value before the query runs; use .is_defined(), "
            ".size().gt(0) or .some(...), and combine conditions with .and_(), .or_() and .not_()"
        )

    # --- the node itself

    @property
    def id(self) -> NodeExpr:
        """The node, for comparing it or asking what kind of term it is."""
        itself = NodeExpr(m.PathValue(self._path), self._filter)
        itself._shared = self._shared
        return itself

    def types(self) -> Relation:
        """The RDF types of the node."""
        return Relation(self._child(TYPES), self._filter)

    def __eq__(self, other: object) -> Predicate:  # type: ignore[override]
        return self.id == other  # type: ignore[return-value]

    def __ne__(self, other: object) -> Predicate:  # type: ignore[override]
        return ~(self == other)

    __hash__ = object.__hash__

    def equals(self, other: object) -> Predicate:
        """Whether it is this node; of several nodes, whether one of them is."""
        return self == other

    def not_equals(self, other: object) -> Predicate:
        """Whether it is another node; of several nodes, whether none of them is this one."""
        return self != other

    def one_of(self, nodes: Iterable[object]) -> Condition:
        return self.id.one_of(nodes)  # type: ignore[arg-type]

    def not_one_of(self, nodes: Iterable[object]) -> Condition:
        return self.id.not_one_of(nodes)  # type: ignore[arg-type]

    def is_defined(self) -> Condition:
        return self.id.is_defined()

    def is_not_defined(self) -> Condition:
        return self.id.is_not_defined()

    # --- its members

    def as_(self, shape: type[Shape]) -> Relation:
        """Reads the nodes as another shape: `p.pets.as_(Dog).guard_dog_level`."""
        iri = getattr(shape, "__iri__", None)
        if not isinstance(iri, str):
            raise QueryError(f"as_() takes a shape class, got {shape!r}")
        found = copy(self)
        found._path = replace(self._path, cast=iri)
        return found

    def some(self, condition: MemberCondition = _exists) -> Quantifier:
        """Whether at least one member meets the condition; without one, whether there is any."""
        return Quantifier(filtered(self._quantified("some", condition), self._filter))

    def none(self, condition: MemberCondition = _exists) -> Quantifier:
        """Whether no member meets the condition; without one, whether there is none."""
        found = replace(self._quantified("none", condition), negated=True)
        return Quantifier(filtered(found, self._filter))

    def every(self, condition: MemberCondition) -> Quantifier:
        """Whether every member meets the condition. It holds when there are no members."""
        # "All meet it" is "none does not".
        found = self._quantified("every", condition)
        found = replace(found, predicate=m.negate(found.predicate), negated=True)
        return Quantifier(filtered(found, self._filter))

    def _quantified(self, name: str, condition: MemberCondition) -> m.Quantifier:
        self._needs_set(name)
        return m.Quantifier(self._path, *self._condition(condition))

    def _condition(self, condition: MemberCondition) -> tuple[m.Condition, m.Scope]:
        """What a function says of a member, and the scope in which that member is the node."""
        scope = m.Scope()
        member = Relation(m.Path(self._path.member_shape, scope=scope))
        return condition_model(condition_on(member, condition)), scope

    def _needs_set(self, name: str) -> None:
        if self._path.is_single:
            raise QueryError(
                f"{str(self._path) or 'the subject'} is one node, .{name}() is for relations with "
                "several; use its properties directly"
            )

    def size(self) -> NumExpr:
        """How many members there are; after `.where()` how many meet it, in a selected field."""
        self._needs_set("size")
        return size_of(self)

    def where(self, condition: MemberCondition) -> Relation:
        """Only the members that meet the condition: in a selected or sorted field, or right
        before `.some()`, `.none()`, `.every()` and `.equals()`."""
        if not self._path.steps:
            raise QueryError("to filter the nodes that are read, .select(...).where(...)")
        self._needs_set("where")
        found = copy(self)
        found._filter = filter_on(self._path, self._filter, *self._condition(condition))
        return found

    # --- what to read of them

    def select(self, fields: Any = None, /) -> Select[Any, Any]:
        """Reads these fields of every member, as an object per member. Without fields it is the
        path to the members, to go on from: `p.pets.select().limit(2)`."""
        from .select import Select

        return Select._of_relation(self, fields)

    def select_all(self) -> Select[Any, Any]:
        """Reads every property of the members."""
        return self.select(registry.shape_info(self._path.member_shape).labels)

    def preload_for(self, component: Preloadable) -> Select[Any, Any]:
        """Reads what a component needs of the members."""
        from .select import preloaded

        return preloaded(self, component)


#: The names shape classes and relations use themselves; properties need others.
RESERVED = frozenset(name for name in vars(Relation) if not name.startswith("_"))


_BY_TYPE: tuple[tuple[type | tuple[type, ...], type[LiteralExpr]], ...] = (
    (str, StrExpr),
    (bool, BoolExpr),
    ((int, float, Decimal), NumExpr),
    (date, DateExpr),
)


def expression_for(path: m.Path, filter_: m.Filter | None) -> object:
    prop = path.last
    assert prop is not None
    if prop.is_list:
        return ListExpr(m.PathValue(path))
    if prop.is_relation:
        return Relation(path, filter_)
    if issubclass(prop.python_type, ValueType):
        value = m.PathValue(path)
        if path.is_single:
            return prop.python_type.expression(value, filter_)
        return prop.python_type.expression_set(value, filter_, prop.python_type.expression)
    expression = next(
        (kind for types, kind in _BY_TYPE if issubclass(prop.python_type, types)),
        # In data a text often has no datatype, and no annotation says what it is.
        StrExpr if prop.is_literal and registry.catalog_of(prop.id) else TermExpr,
    )
    if path.is_single:
        return expression(m.PathValue(path), filter_)
    return LiteralSet(m.PathValue(path), filter_, expression)


def unknown_property(shape: ShapeInfo, name: str) -> UnknownPropertyError:
    attributes = {prop.label: attribute for attribute, prop in shape.by_attribute.items()}
    close = get_close_matches(name, [*attributes.values(), *attributes], 1)
    hint = f"; did you mean {attributes.get(close[0], close[0])}?" if close else ""
    if not close and shape.id == ROOT_SHAPE:
        hint = "; the relation declares no shape for its values, read them as one with .as_(Shape)"
    return UnknownPropertyError(f"{shape.name} has no property {name}{hint}")
