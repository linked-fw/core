"""Reads the data of a mutation and checks it against its shape."""

from __future__ import annotations

import math
import re
from collections.abc import Iterable, Iterator, Mapping
from datetime import date
from decimal import Decimal
from typing import TYPE_CHECKING, Any, cast

from . import _model as m
from . import registry
from ._patterns import matches
from ._values import LITERAL_TYPES, brief, constant, described, listed, node_id, number, other_day
from .errors import QueryError, ValidationError, refuses_deep
from .expressions import ExpressionNode, LiteralSet, Quantifier, operand
from .literals import TypedLiteral
from .metadata import NODE_KINDS, PropertyInfo
from .nodes import Node
from .ontologies import shacl, xsd
from .query_context import Context
from .relations import Relation

if TYPE_CHECKING:
    from ._values import Literal
    from .shape import Shape


@refuses_deep
def read_data(data: Shape, node: m.Scope | None = None, *, complete: bool) -> m.NodeData:
    """The model of a described node.

    `complete` data must have every required property. Raises one error with everything that is
    wrong. Computed values are read of `node`.
    """
    reader = _Reader(type(data).__iri__, node, complete)
    described = reader.node(data, None)
    if reader.refused is not None:
        raise reader.refused
    if reader.problems:
        raise ValidationError(reader.problems)
    return described


class _Reader:
    def __init__(self, shape: str, computed_of: m.Scope | None, complete: bool) -> None:
        self.shape = shape
        self.computed_of = computed_of
        self.complete = complete
        self.problems: list[str] = []
        self._open: list[Shape] = []
        #: What cannot be written at all. It is an error of its own when nothing else is wrong.
        self._refused: list[QueryError] = []

    def node(self, data: Shape, value_shape: str | None, *, nested: bool = False) -> m.NodeData:
        if any(data is outer for outer in self._open):
            raise QueryError(f"{brief(data)} contains itself; refer to it by its id")
        self._open.append(data)
        shape = type(data).__shape__
        given = data._values
        if self.complete:
            for prop in shape.all_properties:
                if prop.min_count and prop.label not in given and not prop.deactivated:
                    self._problem(prop, f"is required (at least {prop.min_count})")
        values = []
        for label, value in given.items():
            found = shape.find(label)
            assert found is not None
            values.append((found, self._checked(found, value)))
        self._open.pop()
        # A node of a relation says its shape only when the relation does not.
        named = shape.id if nested and shape.id != value_shape else None
        return m.NodeData(named, data.id, tuple(values))

    def _problem(self, prop: PropertyInfo, problem: str) -> None:
        self.problems.append(f"{_name(prop)} {problem}")

    @property
    def refused(self) -> QueryError | None:
        return self._refused[0] if len(self.problems) == 1 and self._refused else None

    # --- one property

    def _checked(self, prop: PropertyInfo, value: Any) -> m.Value:
        depth = len(self._open)
        try:
            return self._property(prop, value)
        except QueryError as error:
            del self._open[depth:]
            self._refused.append(error)
            self.problems.append(str(error))
            return m.Unset()

    def _property(self, prop: PropertyInfo, value: Any) -> m.Value:
        from .mutations import UNSET, Change

        if value is UNSET:
            return m.Unset()
        if value is None:
            if prop.min_count and not prop.deactivated:
                self._problem(prop, "is required and cannot be cleared")
            return m.Unset()
        if prop.is_list:
            self._refuse_disallowed(prop)  # also an empty list
            return self._list(prop, value)
        if isinstance(value, Change):
            return self._change(prop, value)
        if isinstance(value, (ExpressionNode, LiteralSet, Relation, Quantifier)):
            self._refuse_disallowed(prop)
            return self._expression(value)
        if isinstance(value, Context):
            self._refuse_disallowed(prop)
            return m.ContextRef(value.name)
        if isinstance(value, (Mapping, bytes, bytearray)):
            raise QueryError(
                f"{_name(prop)} cannot be {brief(value)}; describe a node as Person(...)"
            )
        many = is_many(value)
        values = listed(value) if many else (value,)
        if not prop.deactivated:
            self._count(prop, len(values))
        items = tuple(self._item(prop, item) for item in values)
        return m.ValueList(items) if many else items[0]

    def _expression(self, value: Any) -> m.Expression:
        expression = m.of_query(operand(value), self.shape, self.computed_of)
        if isinstance(expression, m.PathValue):
            raise QueryError(
                f"a property alone ({expression.path}) cannot be a value; "
                "compute something from it, or read it first"
            )
        return expression

    def _refuse_disallowed(self, prop: PropertyInfo, count: int = 1) -> None:
        if prop.max_count == 0 and not prop.deactivated:
            self._count(prop, count)

    def _count(self, prop: PropertyInfo, count: int) -> None:
        if prop.max_count == 0 and count:
            self._problem(prop, "is disallowed on this shape")
        elif prop.max_count is not None and count > prop.max_count:
            self._problem(prop, f"takes at most {prop.max_count} value(s), got {count}")
        if prop.min_count is not None and count < prop.min_count:
            self._problem(prop, f"needs at least {prop.min_count} value(s), got {count}")

    def _list(self, prop: PropertyInfo, value: Any) -> m.Value:
        if not is_many(value):
            self._problem(prop, f"is a list: give all its members in order, not {brief(value)}")
            return m.Unset()
        items = []
        for item in listed(value):
            is_node = isinstance(item, Node) or described(item)
            if not is_node and not isinstance(item, LITERAL_TYPES):
                self._problem(prop, f"has members that are literals or nodes, got {brief(item)}")
            elif prop.list_member_kind == shacl.Literal and is_node:
                self._problem(prop, f"has literal members, got {brief(item)}")
            elif prop.list_member_kind == shacl.IRI and not is_node:
                self._problem(prop, f"has nodes as members, got {brief(item)}")
            elif not is_node and (problem := _type_problem(prop, item)):
                self._problem(prop, f"has members of another type: one {problem}")
            else:
                iri = node_id(item)
                items.append(m.NodeRef(iri) if iri else constant(cast("Literal", item)))
        return m.ValueList(tuple(items))

    def _change(self, prop: PropertyInfo, change: Any) -> m.Value:
        if not prop.value_shape:
            raise QueryError(
                f"{_name(prop)} has no shape for its values, so change() cannot be used; "
                "give all values"
            )
        add = remove = None
        if change.add is not None:
            values = listed(change.add) if is_many(change.add) else (change.add,)
            self._refuse_disallowed(prop, len(values))
            add = tuple(self._item(prop, value) for value in values)
        if change.remove is not None:
            nodes = change.remove if is_many(change.remove) else [change.remove]
            remove = tuple(map(_removed, nodes))
        return m.SetChange(add, remove)

    # --- one value

    def _item(self, prop: PropertyInfo, value: Any) -> m.Value:
        from .shape import Shape

        if isinstance(value, (ExpressionNode, LiteralSet, Relation)):
            return self._expression(value)
        if isinstance(value, Context):
            return m.ContextRef(value.name)
        if value is None or is_many(value):
            raise QueryError(f"{_name(prop)} cannot have {brief(value)} among its values")
        is_node = isinstance(value, (Node, Shape))
        if not is_node and not isinstance(value, LITERAL_TYPES):
            raise QueryError(
                f"{_name(prop)} cannot be {brief(value)}; a value is a literal, a Node, or a "
                "described node such as Person(name=...)"
            )
        if not prop.deactivated:
            kind = _kind_problem(prop, is_node)
            problems = [kind] if kind else list(_literal_problems(prop, value))
            if not kind and prop.in_ and not _is_one_of(value, prop.in_):
                problems.append(
                    f"must be one of {', '.join(map(str, prop.in_))}, got {brief(value)}"
                )
            for problem in problems:
                self._problem(prop, problem)
            if problems:
                return m.Unset()
        if isinstance(value, Node):
            return m.NodeRef(value.id)
        if isinstance(value, Shape):
            return self._described(prop, value)
        return constant(value)

    def _described(self, prop: PropertyInfo, value: Shape) -> m.Value:
        shape, expected = type(value).__iri__, prop.value_shape
        is_known = value.id is not None and (value._read is not None or not value._values)
        # A node that was read as something more general may be what is expected.
        if (
            expected
            and not registry.is_sub_shape(shape, expected)
            and not (is_known and registry.is_sub_shape(expected, shape))
        ):
            more = f"; if it is one too, give Node({value.id!r})" if is_known else ""
            self._problem(
                prop,
                f"takes {registry.shape_info(expected).name}, got {type(value).__name__}{more}",
            )
            return m.Unset()
        if is_known:
            assert value.id is not None
            return m.NodeRef(value.id)
        return self.node(value, prop.value_shape, nested=True)


def _name(prop: PropertyInfo) -> str:
    """The property as a developer writes it: `Person.best_friend`."""
    shape = prop.id.rpartition("/")[2].rpartition(".")[0]
    return f"{shape}.{prop.attribute or prop.label}"


def is_many(value: object) -> bool:
    return isinstance(value, Iterable) and not isinstance(value, str)


def _removed(node: object) -> m.NodeRef | m.ContextRef:
    if (iri := node_id(node)) is not None:
        return m.NodeRef(iri)
    if isinstance(node, Context):
        return m.ContextRef(node.name)
    raise QueryError(f"change(remove=...) takes nodes, got {brief(node)}")


# --- checks ---------------------------------------------------------------------------------


def _kind_problem(prop: PropertyInfo, is_node: bool) -> str | None:
    if prop.is_literal and is_node:
        return "is a literal, but was given a node"
    wants_node = prop.node_kind in NODE_KINDS or (
        prop.node_kind is None and bool(prop.value_shape or prop.class_)
    )
    if wants_node and not is_node:
        return "is a relation, but was given a literal; use Node(...) or describe the node"
    return None


_TIME = re.compile(
    r"([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,3})?"
    r"(Z|[+-]([01][0-9]|2[0-3]):[0-5][0-9])?"
)
_WHOLE = (xsd.integer, xsd.long)
_NUMBERS = (xsd.decimal, xsd.float, xsd.double)
#: The datatypes that Python has values for.
_WITH_VALUES = (xsd.string, xsd.boolean, xsd.date, xsd.dateTime, xsd.time, *_WHOLE, *_NUMBERS)


def _type_problem(prop: PropertyInfo, value: Any) -> str | None:
    """What is wrong with the value by the annotation, which may say more than the datatype."""
    of = prop.python_type
    if issubclass(of, TypedLiteral) and not isinstance(value, of):
        return f"is a {of.__name__}, got {brief(value)}"
    if of is not str or isinstance(value, (str, Node, TypedLiteral)) or described(value):
        return None
    return f"is text, got {brief(value)}"


def _literal_problems(prop: PropertyInfo, value: Any) -> Iterator[str]:
    datatype = prop.datatype
    is_number = isinstance(value, (int, float, Decimal)) and not isinstance(value, bool)
    is_finite = is_number and (isinstance(value, int) or math.isfinite(value))
    if problem := _type_problem(prop, value):
        yield problem
    elif isinstance(value, TypedLiteral):
        if datatype in _WITH_VALUES:
            yield f"has values of its own datatype, {datatype}, got {brief(value)}"
    elif datatype == xsd.string and not isinstance(value, str):
        yield f"is text, got {brief(value)}"
    elif datatype == xsd.boolean and not isinstance(value, bool):
        yield f"is True or False, got {brief(value)}"
    elif datatype in _WHOLE and not (is_finite and value % 1 == 0):
        yield f"is a whole number, got {brief(value)}"
    elif datatype in _NUMBERS and not is_finite:
        yield f"is a number, got {brief(value)}"
    elif datatype in (xsd.date, xsd.dateTime) and not isinstance(value, date):
        yield f"is a date, got {brief(value)}"
    elif datatype == xsd.date and (problem := other_day(value)):
        yield problem
    elif datatype == xsd.time and not (isinstance(value, str) and _TIME.fullmatch(value)):
        yield f"is a time such as '14:30:00' or '14:30:00.250Z', got {brief(value)}"
    if isinstance(value, (int, float, Decimal)) and is_number:
        yield from _range_problems(prop, value)
    if isinstance(value, str):
        yield from _text_problems(prop, value)


def _range_problems(prop: PropertyInfo, given: float | Decimal) -> Iterator[str]:
    """Compares the numbers that are written: `Decimal("0.1")` and `0.1` are the same there."""
    value = number(given)
    if prop.min_inclusive is not None and value < number(prop.min_inclusive):
        yield f"must be at least {prop.min_inclusive}, got {given}"
    if prop.max_inclusive is not None and value > number(prop.max_inclusive):
        yield f"must be at most {prop.max_inclusive}, got {given}"
    if prop.min_exclusive is not None and value <= number(prop.min_exclusive):
        yield f"must be above {prop.min_exclusive}, got {given}"
    if prop.max_exclusive is not None and value >= number(prop.max_exclusive):
        yield f"must be below {prop.max_exclusive}, got {given}"


def _text_problems(prop: PropertyInfo, value: str) -> Iterator[str]:
    # Lengths are in UTF-16 units, as every implementation of the contract counts them.
    length = len(value.encode("utf-16-le", "surrogatepass")) // 2
    if prop.min_length is not None and length < prop.min_length:
        yield f"must have at least {prop.min_length} character(s), got {length}"
    if prop.max_length is not None and length > prop.max_length:
        yield f"must have at most {prop.max_length} character(s), got {length}"
    if prop.pattern is not None and not matches(prop.pattern, prop.pattern_flags, value):
        yield f"must match /{prop.pattern}/{prop.pattern_flags}, got {brief(value)}"


def _is_one_of(value: Any, allowed: tuple[Any, ...]) -> bool:
    from .shape import Shape

    if isinstance(value, Shape):
        value = None if value.id is None else Node(value.id)
    value = _as_written(value)
    return any(
        value == term and isinstance(value, bool) == isinstance(term, bool)
        for term in map(_as_written, allowed)
    )


def _as_written(value: Any) -> Any:
    return number(value) if isinstance(value, (float, Decimal)) else value
