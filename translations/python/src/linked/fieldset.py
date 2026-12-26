"""Selections that stand on their own, to share and combine."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import replace
from typing import TYPE_CHECKING, Any

from . import _model as m
from . import registry
from ._encode import At, field_json, fieldset_json
from ._fields import fields_of, one_of_each_name
from ._json import dumps
from ._values import listed
from .errors import QueryError, refuses_deep

if TYPE_CHECKING:
    from .select import FieldsOf
    from .shape import Shape, ShapeT


class FieldSet:
    """A reusable selection of a shape: `FieldSet.for_(Person, lambda p: [p.name, p.knows.name])`.

    Takes what `select()` takes: a function, or a list. The list has labels as on the wire
    (`"bestFriend.name"`), other field sets, and mappings from a relation to the labels or the
    field set of its members: `{"friends": ["name", "hobby"]}`.
    """

    __slots__ = ("_fields", "shape")

    shape: type[Shape]
    _fields: tuple[m.Field, ...]

    @classmethod
    @refuses_deep
    def for_(cls, shape: type[ShapeT], fields: FieldsOf[ShapeT], /) -> FieldSet:
        """These fields of a shape."""
        return cls._make(shape, fields_of(shape.__iri__, fields))

    @classmethod
    def _make(cls, shape: type[Shape], fields: Iterable[m.Field]) -> FieldSet:
        made = object.__new__(cls)
        made.shape = shape
        made._fields = one_of_each_name(fields)
        return made

    @classmethod
    def all(cls, shape: type[Shape], depth: int = 1) -> FieldSet:
        """Every property. With a depth above 1 relations become selects of their shape.

        Each shape is written out once, where it is first met.
        """
        if depth < 1:
            raise QueryError("FieldSet.all() needs a depth of 1 or more")
        return cls._make(shape, _all(shape.__iri__, None, depth, {shape.__iri__}))

    @classmethod
    def merge(cls, sets: Iterable[FieldSet]) -> FieldSet:
        """The fields of all these sets, each once. A relation that several of them read the
        members of is read with the fields of all."""
        sets = listed(sets)
        if not sets:
            raise QueryError("FieldSet.merge() needs at least one field set")
        first = sets[0]
        for other in sets:
            if other.shape is not first.shape:
                raise QueryError(
                    f"cannot merge the fields of {first.shape.__name__} and {other.shape.__name__}"
                )
        return first._with(field for each in sets for field in each._fields)

    def add(self, fields: FieldsOf[Any], /) -> FieldSet:
        """This set and the fields it does not have yet."""
        return self._with((*self._fields, *fields_of(self.shape.__iri__, fields)))

    def _with(self, fields: Iterable[m.Field]) -> FieldSet:
        return self._make(self.shape, _combined(fields, At(self.shape.__iri__)))

    def set(self, fields: FieldsOf[Any], /) -> FieldSet:
        """Other fields of the same shape."""
        return self.for_(self.shape, fields)

    def remove(self, labels: Iterable[str]) -> FieldSet:
        """Without the paths that end in one of these labels."""
        labels = _labels(labels)
        return self._make(self.shape, (f for f in self._fields if _last_label(f) not in labels))

    def pick(self, labels: Iterable[str]) -> FieldSet:
        """Only the paths that end in one of these labels, in the order of this set."""
        labels = _labels(labels)
        return self._make(self.shape, (f for f in self._fields if _last_label(f) in labels))

    def paths(self) -> tuple[str, ...]:
        """The selected paths as dotted labels."""
        return tuple(str(field.path) for field in self._fields if isinstance(field, m.PathField))

    def to_json(self) -> str:
        return fieldset_json(self.shape.__iri__, self._fields)

    def __repr__(self) -> str:
        return f"<FieldSet of {self.shape.__name__}: {', '.join(self.paths())}>"


def _labels(labels: Iterable[str]) -> tuple[str, ...]:
    if isinstance(labels, str):
        raise QueryError(f"a list of labels is needed, got the string {labels!r}")
    return listed(labels)


def _last_label(field: m.Field) -> str | None:
    last = field.path.last if isinstance(field, m.PathField) else None
    return None if last is None else last.label


def _combined(fields: Iterable[m.Field], at: At) -> Iterable[m.Field]:
    """The fields without repeats: all of a field but what it reads of its members tells it from
    another one."""
    kept: dict[str, m.Field] = {}
    for field in fields:
        if isinstance(field, m.ComputedField):
            kept.setdefault(dumps(field_json(field, at)), field)
            continue
        itself = field_json(replace(field, select=None), at)
        key = dumps([itself, field.path.member_shape, field.preloaded])
        other = kept.get(key)
        assert not isinstance(other, m.ComputedField)
        kept[key] = field if other is None else _both(other, field, at)
    return kept.values()


def _both(first: m.PathField, second: m.PathField, at: At) -> m.PathField:
    """One relation of two sets, with the nested fields of both."""
    one, two = first.select, second.select
    if _page(one) != _page(two):
        raise QueryError(
            f"one set has {first.path} with a limit, an offset or an order that the other does not "
            "have; give one of the two a name"
        )
    if one is None or two is None:
        return first if two is None else second
    shape = first.path.member_shape
    others = (m.moved(field, shape, two.scope, one.scope) for field in two.fields)
    fields = _combined((*one.fields, *others), at.inside(one.scope, shape))
    return replace(first, select=replace(one, fields=one_of_each_name(fields)))


def _page(select: m.SubSelect | None) -> object:
    if select is None:
        return None, None, []
    order = [(str(key.key), key.descending) for key in select.order]
    return select.limit, select.offset, order


def _all(shape: str, node: m.Scope | None, depth: int, written: set[str]) -> tuple[m.Field, ...]:
    fields = []
    for prop in registry.shape_info(shape).all_properties:
        member = prop.value_shape
        select = None
        if depth > 1 and member and member not in written:
            written.add(member)
            scope = m.Scope()
            select = m.SubSelect(scope, _all(member, scope, depth - 1, written))
        fields.append(m.PathField(m.Path(shape, scope=node).child(prop), select=select))
    return tuple(fields)
