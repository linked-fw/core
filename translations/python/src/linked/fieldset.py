"""Selections that stand on their own, to share and combine."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import TYPE_CHECKING, Any

from . import _model as m
from . import registry
from ._encode import fieldset_json
from ._fields import field_of, fields_of, nested_fields, one_of_each_name, path_by_labels
from ._json import in_order
from ._values import listed
from .errors import QueryError, refuses_deep

if TYPE_CHECKING:
    from .shape import Shape


class FieldSet:
    """A reusable selection of a shape: `FieldSet(Person, Person.name, Person.friends.name)`.

    Takes what `select()` takes, and mappings from a relation to labels or to another field set:
    `{"friends": ["name", "hobby"]}`. Labels are the names on the wire (`"bestFriend"`).
    """

    __slots__ = ("_fields", "shape")

    def __init__(self, shape: type[Shape], /, *fields: Any, **named: Any) -> None:
        self.shape = shape
        self._fields: tuple[m.Field, ...] = _entries(shape, fields, named)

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
        return cls._make(shape, _all(shape.__iri__, depth, {shape.__iri__}))

    @classmethod
    def merge(cls, sets: Iterable[FieldSet]) -> FieldSet:
        """The fields of all these sets, each path once."""
        sets = listed(sets)
        if not sets:
            raise QueryError("FieldSet.merge() needs at least one field set")
        fields: list[m.Field] = []
        kept: dict[tuple[str, bool], m.Field] = {}
        first = sets[0]
        for other in sets:
            if other.shape is not first.shape:
                raise QueryError(
                    f"cannot merge the fields of {first.shape.__name__} and {other.shape.__name__}"
                )
            for field in other._fields:
                key = (_path(field), isinstance(field, m.PathField) and field.count)
                if key in kept:
                    _refuse_other(first.shape, kept[key], field)
                else:
                    kept[key] = field
                    fields.append(field)
        return cls._make(first.shape, fields)

    def add(self, /, *fields: Any, **named: Any) -> FieldSet:
        """This set and the fields it does not have yet."""
        combined = list(self._fields)
        kept = {_path(field): field for field in reversed(self._fields)}
        for field in _entries(self.shape, fields, named):
            if _path(field) in kept:
                _refuse_other(self.shape, kept[_path(field)], field)
            else:
                combined.append(field)
        return self._make(self.shape, combined)

    def set(self, /, *fields: Any, **named: Any) -> FieldSet:
        """Other fields of the same shape."""
        return FieldSet(self.shape, *fields, **named)

    def remove(self, *labels: str) -> FieldSet:
        """Without the paths that end in one of these labels."""
        return self._make(self.shape, (f for f in self._fields if _last_label(f) not in labels))

    def pick(self, *labels: str) -> FieldSet:
        """Only the paths that end in one of these labels, in the order of this set."""
        return self._make(self.shape, (f for f in self._fields if _last_label(f) in labels))

    @property
    def paths(self) -> tuple[str, ...]:
        """The selected paths as dotted labels."""
        return tuple(str(field.path) for field in self._fields if isinstance(field, m.PathField))

    def to_json(self) -> str:
        return fieldset_json(self.shape.__iri__, self._fields)

    def __repr__(self) -> str:
        return f"<FieldSet of {self.shape.__name__}: {', '.join(self.paths)}>"


@refuses_deep
def _entries(
    shape: type[Shape], items: Iterable[Any], named: Mapping[str, Any]
) -> tuple[m.Field, ...]:
    scope = shape.__iri__
    fields: list[m.Field] = []
    for item in items:
        if not isinstance(item, Mapping):
            fields += fields_of(scope, [item], {})
            continue
        for label, inner in in_order(item):
            relation = path_by_labels(scope, label)
            if not isinstance(inner, FieldSet):
                member = registry.shape_by_iri(relation.member_shape)
                alone = isinstance(inner, (str, Mapping))
                inner = FieldSet(member, *([inner] if alone else listed(inner)))
            fields += nested_fields(relation, inner)
    fields += (field_of(scope, item, name) for name, item in in_order(named))
    return one_of_each_name(fields)


def _last_label(field: m.Field) -> str | None:
    last = field.path.last if isinstance(field, m.PathField) else None
    return None if last is None else last.label


def _refuse_other(shape: type[Shape], kept: m.Field, dropped: m.Field) -> None:
    """A path is in a set once, and computed fields share one place. Core drops the second field
    without a word; that is only right when it is the same."""
    iri = shape.__iri__
    if fieldset_json(iri, (kept,)) != fieldset_json(iri, (dropped,)):
        what = f"{dropped.path}" if isinstance(dropped, m.PathField) else "a computed field"
        raise QueryError(
            f"the set has {what} already, with another name, filter, count, expression or nested "
            "select; name all of them in one FieldSet(...)"
        )


def _path(field: m.Field) -> str:
    return str(field.path) if isinstance(field, m.PathField) else ""


def _all(shape: str, depth: int, written: set[str]) -> tuple[m.Field, ...]:
    fields = []
    for prop in registry.shape_info(shape).all_properties:
        member = prop.value_shape
        select = None
        if depth > 1 and member and member not in written:
            written.add(member)
            select = m.SubSelect(_all(member, depth - 1, written))
        fields.append(m.PathField(m.Path(shape).child(prop), select=select))
    return tuple(fields)
