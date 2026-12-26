"""From what `select()` accepts to the fields of the query model."""

from __future__ import annotations

from collections.abc import Iterable, Iterator, Mapping
from typing import TYPE_CHECKING, Any

from . import _model as m
from . import registry
from ._json import in_order
from ._values import brief, listed
from .errors import QueryError, UnknownPropertyError, refuses_deep
from .expressions import ExpressionNode, ListExpr, LiteralSet, NumExpr, Quantifier, called, operand
from .relations import Relation

if TYPE_CHECKING:
    from .fieldset import FieldSet


@refuses_deep
def fields_of(shape: str, fields: Any, member: m.Scope | None = None) -> tuple[m.Field, ...]:
    """What a select reads: `fields` as a function of the node, a `FieldSet`, or labels.

    `member` is the node of a nested select; of its fields those that are `None` are left out.
    """
    from .fieldset import FieldSet

    if isinstance(fields, FieldSet):
        found = fields._fields
    elif isinstance(fields, (list, tuple)):
        found = labelled_fields(shape, fields)
    elif not callable(fields) or isinstance(fields, type):
        raise QueryError(
            "the fields are written as a function: .select(lambda p: [p.name, p.age]), or given as "
            f"a FieldSet or a list of labels; got {fields!r}"
        )
    else:
        node = m.Scope() if member is None else member
        written = called(fields, Relation(m.Path(shape, scope=node)))
        found = tuple(_written(shape, written, member))
        if member is None:
            return one_of_each_name(m.of_query(field, shape, node) for field in found)
    return one_of_each_name(_of_node(field, shape, member) for field in found)


def _of_node(field: m.Field, shape: str, member: m.Scope | None) -> m.Field:
    """A field of a field set or labels, as one of this node."""
    if member is None:
        return m.of_query(field, shape)
    return m.moved(field, shape, None, member)


def _written(shape: str, value: Any, member: m.Scope | None) -> Iterator[m.Field]:
    """The fields a function gives: one, a list of them, or a dict that names them."""
    from .fieldset import FieldSet

    if isinstance(value, Mapping):
        for name, item in in_order(value):
            if item is not None or member is None:
                yield _own(field_of(item, name), member)
    elif isinstance(value, (list, tuple)):
        for item in value:
            if isinstance(item, Mapping):
                raise QueryError(
                    "a dict that names the fields has all of them; it cannot be part of a list"
                )
            if item is not None or member is None:
                yield from _written(shape, item, member)
    elif isinstance(value, FieldSet):
        yield from (_of_node(field, shape, member) for field in value._fields)
    else:
        yield _own(field_of(value, None), member)


def _own(field: m.Field, member: m.Scope | None) -> m.Field:
    """A nested select reads its member. Of the nodes around it, it can have computed values, and
    a single literal is one."""
    if member is None or isinstance(field, m.ComputedField) or field.path.scope is member:
        return field
    path = field.path
    if (
        path.last is None
        or path.last.is_relation
        or not path.is_single
        or field != m.PathField(path, field.name)
    ):
        raise QueryError(
            f"a nested select cannot have {path.in_python()} of a node around it as a field: only "
            "single literals and computed values. Select it there, beside the nested select"
        )
    return m.ComputedField(m.PathValue(path), field.name)


def labelled_fields(scope: str, items: Iterable[Any]) -> tuple[m.Field, ...]:
    """Fields by label, as on the wire (`"bestFriend.name"`), with field sets, with mappings
    from a relation to labels or a field set of its members, and with paths that have a name for
    their end: `{"path": "bestFriend.hobby", "as": "hobby"}`."""
    from .fieldset import FieldSet

    fields: list[m.Field] = []
    for item in items:
        if isinstance(item, str):
            fields.append(m.PathField(path_by_labels(scope, item)))
        elif isinstance(item, FieldSet):
            fields += (m.of_query(field, scope) for field in item._fields)
        elif isinstance(item, Mapping) and item.keys() == {"path", "as"}:
            path = m.PathValue(path_by_labels(scope, item["path"]))
            fields.append(field_of(ExpressionNode(path).shared_as(item["as"]), None))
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
def field_of(item: object, name: str | None) -> m.Field:
    if name == "":
        raise QueryError("a field of the result needs a name that is not empty")
    from .select import SelectBase

    if isinstance(item, SelectBase):
        return item._as_field(name)
    if isinstance(item, Relation):
        return m.PathField(item._path, name, item._filter, shared=item._shared)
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
            shared = None if isinstance(item, ListExpr) else item._shared
            return m.PathField(item._expression.path, name, item._filter, shared=shared)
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
        inner = field.path.rooted_at(relation.member_shape, None)
        path = relation
        for step in inner.steps:
            path = m.Path(path.root, (*path.steps, m.Step(step.prop, step.cast or path.cast)))
        path = m.Path(path.root, path.steps, inner.cast)
        nested.append(m.PathField(path))
    return tuple(nested)
