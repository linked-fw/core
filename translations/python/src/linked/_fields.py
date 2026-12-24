"""From what `select()` accepts to the fields of the query model."""

from __future__ import annotations

from collections.abc import Iterable, Iterator, Mapping
from typing import TYPE_CHECKING, Any

from . import _model as m
from . import registry
from ._json import in_order
from ._values import brief, listed
from .errors import QueryError, UnknownPropertyError, refuses_deep
from .expressions import ExpressionNode, ListExpr, LiteralSet, NumExpr, Quantifier, operand
from .relations import Relation

if TYPE_CHECKING:
    from .fieldset import FieldSet


@refuses_deep
def fields_of(scope: str, fields: Any, start: Relation | None = None) -> tuple[m.Field, ...]:
    """What a select reads: `fields` as a function of the node, a `FieldSet`, or labels.

    `start` is the member of a nested select; of its fields those that are `None` are left out.
    """
    from .fieldset import FieldSet

    if isinstance(fields, FieldSet):
        return one_of_each_name(m.field_at(field, scope) for field in fields._fields)
    if isinstance(fields, (list, tuple)):
        return labelled_fields(scope, fields)
    if not callable(fields) or isinstance(fields, type):
        raise QueryError(
            "the fields are written as a function: .select(lambda p: [p.name, p.age]), or given as "
            f"a FieldSet or a list of labels; got {fields!r}"
        )
    node = Relation(m.Path(scope)) if start is None else start
    return one_of_each_name(_written(scope, fields(node), node, nested=start is not None))


def _written(scope: str, value: Any, node: Relation, *, nested: bool) -> Iterator[m.Field]:
    """The fields a function gives: one, a list of them, or a dict that names them."""
    from .fieldset import FieldSet

    if isinstance(value, Mapping):
        for name, item in in_order(value):
            if item is not None or not nested:
                yield _of_node(field_of(scope, item, name), node)
    elif isinstance(value, (list, tuple)):
        for item in value:
            if isinstance(item, Mapping):
                raise QueryError(
                    "a dict that names the fields has all of them; it cannot be part of a list"
                )
            if item is not None or not nested:
                yield from _written(scope, item, node, nested=nested)
    elif isinstance(value, FieldSet):
        yield from (m.field_at(field, scope) for field in value._fields)
    else:
        yield _of_node(field_of(scope, value, None), node)


def _of_node(field: m.Field, node: Relation) -> m.Field:
    """Refuses a field of another node than the one that is read. JSON has only labels, so it
    would be read of this one."""
    paths = [field.path] if isinstance(field, m.PathField) else m.paths_in(field.value)
    refuse_other(paths, node)
    return field


def refuse_other(paths: Iterable[m.Path], node: Relation) -> None:
    for path in paths:
        if path.member is not node._path.member:
            raise QueryError(
                f"{path.in_python()} is a property of another node than the one that is read here; "
                "inside a function use only its own parameter"
            )


def labelled_fields(scope: str, items: Iterable[Any]) -> tuple[m.Field, ...]:
    """Fields by label, as on the wire (`"bestFriend.name"`), with field sets and with mappings
    from a relation to labels or a field set of its members."""
    from .fieldset import FieldSet

    fields: list[m.Field] = []
    for item in items:
        if isinstance(item, str):
            fields.append(m.PathField(path_by_labels(scope, item)))
        elif isinstance(item, FieldSet):
            fields += (m.field_at(field, scope) for field in item._fields)
        elif isinstance(item, Mapping):
            for label, inner in in_order(item):
                relation = path_by_labels(scope, label)
                if not isinstance(inner, FieldSet):
                    member = registry.shape_of(relation.member_shape)
                    inner = FieldSet.for_(
                        member, [inner] if isinstance(inner, (str, Mapping)) else listed(inner)
                    )
                fields += nested_fields(relation, inner)
        else:
            raise QueryError(
                f"a list of fields has labels, field sets and dicts, got {brief(item)}; properties "
                "are written as a function: lambda p: [p.name, p.age]"
            )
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
    return m.field_at(_field(item, name), scope)


def _field(item: object, name: str | None) -> m.Field:
    from .select import SelectBase

    if isinstance(item, SelectBase):
        return item._as_field(name)
    if isinstance(item, Relation):
        return m.PathField(item._path, name, item._filter)
    if isinstance(item, NumExpr) and item._form == "size":
        call = item._expression
        assert isinstance(call, m.Call)
        if not isinstance(call.args[0], m.PathValue):
            raise QueryError(
                "the .size() of a context can be used in a condition, not selected; count with a "
                "select of that node"
            )
        return m.PathField(call.args[0].path, name, item._filter, count=True)
    if isinstance(item, (ExpressionNode, LiteralSet, ListExpr)):
        if is_property(item):
            assert isinstance(item._expression, m.PathValue)
            return m.PathField(item._expression.path, name, item._filter)
        if isinstance(item, LiteralSet):
            raise QueryError(
                f"{item!r} of a context can hold several values, and a field of its own holds one; "
                "read it with a select of that node"
            )
        return m.ComputedField(operand(item), name)
    if isinstance(item, Quantifier):
        raise QueryError(
            "a condition on the members of a relation cannot be a field; "
            "select `.size().gt(0)` of the relation, or the members with .where(...)"
        )
    if isinstance(item, type):
        raise QueryError(
            f"{item.__name__} is a class; the node that is read is the parameter of the function"
        )
    raise QueryError(f"{brief(item)} cannot be selected; give properties and expressions of p")


def is_property(item: ExpressionNode | LiteralSet[Any] | ListExpr) -> bool:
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
