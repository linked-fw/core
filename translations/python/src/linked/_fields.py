"""From what `select()` accepts to the fields of the query model."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import TYPE_CHECKING, Any

from . import _model as m
from . import registry
from ._json import in_order
from .errors import QueryError, UnknownPropertyError, refuses_deep
from .expressions import Expr, ListExpr, LiteralSet, NumExpr, Quantifier, operand
from .relations import Relation

if TYPE_CHECKING:
    from .fieldset import FieldSet


def fields_of(scope: str, items: Iterable[Any], named: Mapping[str, Any]) -> tuple[m.Field, ...]:
    """The fields of one select, read from the shape `scope`. Lists of fields are written out."""
    from .fieldset import FieldSet

    fields: list[m.Field] = []
    for item in items:
        if isinstance(item, FieldSet):
            fields += (m.field_at(field, scope) for field in item._fields)
        elif isinstance(item, (list, tuple)):
            fields += fields_of(scope, item, {})
        else:
            fields.append(field_of(scope, item, None))
    fields += (field_of(scope, item, name) for name, item in in_order(named))
    return one_of_each_name(fields)


def one_of_each_name(fields: Iterable[m.Field]) -> tuple[m.Field, ...]:
    """Refuses a name given to a field when another one has it too: one of them would be lost."""
    fields = tuple(fields)
    having: dict[str | None, list[m.Field]] = {}
    for field in fields:
        having.setdefault(_result_name(field), []).append(field)
    for name, same in having.items():
        if name is not None and len(same) > 1 and any(field.name for field in same):
            what = " and ".join(
                field.path.in_python() if isinstance(field, m.PathField) else "a computed value"
                for field in same
            )
            raise QueryError(f"the result would have {name!r} more than once: {what}")
    return fields


def _result_name(field: m.Field) -> str | None:
    if field.name is None and isinstance(field, m.PathField) and field.path.steps:
        return field.path.steps[0].prop.label
    return field.name


@refuses_deep
def field_of(scope: str, item: object, name: str | None) -> m.Field:
    if name == "":
        raise QueryError("a field of the result needs a name that is not empty")
    return m.field_at(_field(scope, item, name), scope)


def _field(scope: str, item: object, name: str | None) -> m.Field:
    from .select import Select

    if isinstance(item, str):
        return m.PathField(path_by_labels(scope, item), name)
    if isinstance(item, Select):
        return item._as_field(name)
    if isinstance(item, Relation):
        return m.PathField(item._path, name, item._filter)
    if isinstance(item, NumExpr) and item._form == "size":
        call = item._expression
        assert isinstance(call, m.Call)
        assert isinstance(call.args[0], m.PathValue)
        return m.PathField(call.args[0].path, name, count=True)
    if isinstance(item, (Expr, LiteralSet, ListExpr)):
        if is_property(item):
            assert isinstance(item._expression, m.PathValue)
            return m.PathField(item._expression.path, name, item._filter)
        return m.ComputedField(operand(item), name)
    if isinstance(item, Quantifier):
        raise QueryError(
            "a condition on the members of a relation cannot be a field; "
            "select `.size() > 0` of the relation, or the members with .where(...)"
        )
    if isinstance(item, type):
        raise QueryError(f"{item.__name__} is a class; select the node itself with .id")
    raise QueryError(f"{item!r} cannot be selected; give a property, an expression or a label")


def is_property(item: Expr | LiteralSet[Any] | ListExpr) -> bool:
    """Whether an expression is a property itself, rather than something computed."""
    computed = isinstance(item, NumExpr) and item._form is not None
    return isinstance(item._expression, m.PathValue) and not computed


def path_by_labels(scope: str, dotted: str) -> m.Path:
    """A path written as wire labels: `"bestFriend.name"`."""
    path = m.Path(scope)
    for label in dotted.split("."):
        if path.last is not None and not path.last.value_shape:
            raise QueryError(
                f"{path} has no shape to find {label!r} in, reading the path {dotted!r}"
            )
        shape = registry.shape_info(path.member_shape)
        prop = shape.find(label)
        if prop is None:
            raise UnknownPropertyError(
                f"{shape.name} has no property with the label {label!r}, reading {dotted!r}; "
                f"its labels are {', '.join(shape.labels)}"
            )
        path = path.child(prop)
    return path


def nested_fields(relation: m.Path, fields: FieldSet) -> tuple[m.Field, ...]:
    """The paths of a field set, written out from the relation they are read of.

    Only plain paths fit in a longer path. Core loses the rest, so it is refused.
    """
    nested = []
    for field in fields._fields:
        if not isinstance(field, m.PathField) or field != m.PathField(field.path):
            raise QueryError(
                f"a field set nested under {relation} can have plain paths only; read names, "
                f"filters, counts, expressions and nested selects with {relation}.select(...)"
            )
        inner = field.path.rooted_at(relation.member_shape)
        path = relation
        for step in inner.steps:
            path = m.Path(path.root, (*path.steps, m.Step(step.prop, step.cast or path.cast)))
        path = m.Path(path.root, path.steps, inner.cast)
        nested.append(m.PathField(path))
    return tuple(nested)
