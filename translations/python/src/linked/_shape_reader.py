"""Shapes that come as data: the JSON that core's `toWire()` writes, and `ShapeInfo.to_data()`."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from datetime import datetime
from typing import Any, NoReturn

from ._answers import VALUE_TYPES, shown
from .errors import QueryError, ShapeError
from .metadata import PropertyInfo, ShapeInfo
from .nodes import Node
from .paths import Path, PathOperation, to_path

_MISSING: Any = object()


def _wrong(what: str, value: Any) -> NoReturn:
    raise ShapeError(f"{what}, got {shown(value)}")


# --- values ---------------------------------------------------------------------------------


def _text(value: Any) -> str:
    return value if isinstance(value, str) else _wrong("should be a text", value)


def _mark(value: Any) -> bool:
    return value if isinstance(value, bool) else _wrong("should be true or false", value)


def _number(value: Any) -> int | float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        _wrong("should be a number", value)
    return value


def _whole(value: Any) -> int:
    return value if type(value) is int else _wrong("should be a whole number", value)


def _iri(value: Any) -> str:
    iri = value.get("id") if isinstance(value, Mapping) else None
    return iri if isinstance(iri, str) and iri else _wrong('should be {"id": ...}', value)


def _node(value: Any) -> Node:
    return Node(_iri(value))


def _term(value: Any) -> Any:
    if isinstance(value, Mapping):
        moment = value.get("@date")
        return datetime.fromisoformat(moment) if isinstance(moment, str) else _node(value)
    if not isinstance(value, (str, bool, int, float)):
        _wrong("should be a literal or a node", value)
    return value


def _several(read: Callable[[Any], Any]) -> Callable[[Any], tuple[Any, ...]]:
    def read_all(values: Any) -> tuple[Any, ...]:
        if not isinstance(values, (list, tuple)):
            _wrong("should be a list", values)
        return tuple(map(read, values))

    return read_all


def _path(value: Any) -> Path:
    try:
        return to_path(_path_of(value))
    except RecursionError:
        raise ShapeError("is nested too deep") from None


def _path_of(value: Any) -> Path:
    if isinstance(value, str):
        return to_path(value)
    if not isinstance(value, Mapping) or len(value) != 1:
        _wrong("should be a property path", value)
    ((operator, operands),) = value.items()
    if operator == "id":
        return _node(value)
    if operator in ("seq", "alt", "negatedPropertySet"):
        return PathOperation(operator, _several(_path_of)(operands))
    if operator in ("inv", "zeroOrMore", "oneOrMore", "zeroOrOne"):
        return PathOperation(operator, (_path_of(operands),))
    _wrong("should be a property path", operator)


#: Per key of the data the field of the metadata, and what reads it.
_Keys = dict[str, tuple[str, Callable[[Any], Any]]]

_PROPERTY: _Keys = {
    "label": ("label", _text),
    "path": ("path", _path),
    "name": ("name", _text),
    "description": ("description", _text),
    "minCount": ("min_count", _whole),
    "maxCount": ("max_count", _whole),
    "datatype": ("datatype", _node),
    "nodeKind": ("node_kind", _node),
    "class": ("class_", _node),
    "valueShape": ("value_shape", _iri),
    "contains": ("contains", _mark),
    "list": ("is_list", _mark),
    "listMemberKind": ("list_member_kind", _node),
    "in": ("in_", _several(_term)),
    "equalsConstraint": ("equals", _node),
    "disjoint": ("disjoint", _node),
    "lessThan": ("less_than", _node),
    "lessThanOrEquals": ("less_than_or_equals", _node),
    "hasValueConstraint": ("has_value", _term),
    "minInclusive": ("min_inclusive", _number),
    "maxInclusive": ("max_inclusive", _number),
    "minExclusive": ("min_exclusive", _number),
    "maxExclusive": ("max_exclusive", _number),
    "minLength": ("min_length", _whole),
    "maxLength": ("max_length", _whole),
    "pattern": ("pattern", _text),
    "patternFlags": ("pattern_flags", _text),
    "defaultValue": ("default_value", _term),
    "sortBy": ("sort_by", _path),
    "order": ("order", _number),
    "group": ("group", _node),
    "displayRank": ("display_rank", _number),
    "displayHidden": ("display_hidden", _mark),
    "deactivated": ("deactivated", _mark),
    "message": ("message", _several(_text)),
    "severity": ("severity", _node),
    "flags": ("flags", _text),
    "languageIn": ("language_in", _several(_text)),
    "uniqueLang": ("unique_lang", _mark),
    "qualifiedMinCount": ("qualified_min_count", _whole),
    "properties": ("properties", _several(_iri)),
}
_SHAPE: _Keys = {
    "description": ("description", _text),
    "targetClass": ("target_class", _node),
    "closed": ("closed", _mark),
    "ignoredProperties": ("ignored_properties", _several(_node)),
    "dependent": ("dependent", _mark),
    "sharedTargetClass": ("shared_target_class", _mark),
    "displayName": ("display_name", _text),
    "targetSubjectsOf": ("target_subjects_of", _several(_node)),
    "deactivated": ("deactivated", _mark),
    "message": ("message", _several(_text)),
    "severity": ("severity", _node),
    "andShapes": ("and_shapes", _several(_iri)),
    "xoneShapes": ("xone_shapes", _several(_iri)),
    "notShape": ("not_shape", _iri),
}

# --- shapes ---------------------------------------------------------------------------------


def id_of(data: Any) -> str:
    """The IRI of the shape."""
    iri = data.id if isinstance(data, ShapeInfo) else None
    if isinstance(data, Mapping):
        iri = data.get("id")
    if not isinstance(iri, str) or not iri:
        raise ShapeError(f"a shape as data is an object with an `id`, got {data!r:.80}")
    return iri


def parent_of(data: Any) -> str | None:
    """The IRI of the shape it extends."""
    if isinstance(data, ShapeInfo):
        return data.parent.id if data.parent else None
    parent: str | None = _read(data, "extends", _iri, id_of(data), None)
    return parent


def read_shape(data: Any, parent: ShapeInfo | None, root: ShapeInfo | None) -> ShapeInfo:
    """The metadata; `parent` is the shape it extends."""
    iri = id_of(data)
    # Core has the name of the shape in `label` and `sh:name` in `name`.
    name_key = "label" if "label" in data else "name"
    given = _fields(data, _SHAPE, iri)
    if name_key == "label" and "name" in data:
        given["display_name"] = _read(data, "name", _text, iri, None)
    given.setdefault("target_class", parent.target_class if parent else None)
    rows = _read(data, "propertyShapes", _several(_row), iri, ())
    return ShapeInfo(
        id=iri,
        name=_read(data, name_key, _text, iri, None) or iri[max(map(iri.rfind, "/#")) + 1 :],
        package=_read(data, "package", _text, iri, ""),
        properties=tuple(_property(row, iri) for row in rows),
        parent=parent,
        root=root,
        **given,
    )


def _row(value: Any) -> Any:
    return value if isinstance(value, Mapping) else _wrong("should have objects", value)


def _property(data: Any, shape: str) -> PropertyInfo:
    label = data.get("label")
    where = f"{shape}.{label}"
    given = _fields(data, _PROPERTY, where)
    if not label or "path" not in given:
        raise ShapeError(f"<{where}>: a property needs a label and a path")
    if label in ("and", "or", "not") or label.startswith("$") or "." in label:
        raise ShapeError(f"<{where}>: a property cannot have this label, the wire format uses it")
    return PropertyInfo(
        id=_read(data, "id", _text, where, where),
        python_type=VALUE_TYPES.get(given.get("datatype"), object),
        **given,
    )


def _fields(data: Any, keys: _Keys, where: str) -> dict[str, Any]:
    found = {name: _read(data, key, read, where, _MISSING) for key, (name, read) in keys.items()}
    return {name: value for name, value in found.items() if value is not _MISSING}


def _read(data: Any, key: str, read: Callable[[Any], Any], where: str, default: Any) -> Any:
    value = data.get(key)
    if value is None:
        return default
    try:
        return read(value)
    except (QueryError, ShapeError, ValueError) as error:
        raise ShapeError(f"<{where}>: `{key}` {error}") from None
