"""The hash that says whether a stored shape is still the declared one (section 23)."""

from __future__ import annotations

import hashlib
from datetime import datetime

from . import _model as m
from ._json import date_text, number, string, utf16
from ._shape_data import AnyShape, info_of, shape_data
from .literals import TypedLiteral
from .metadata import PropertyInfo

_ALGORITHM = "linked-shape-sync/6"

# Their nodes are always of the same shape, which the canonical text leaves out.
_SHAPE_NOT_SAID = frozenset({"properties", "generatedShapes"})


def shape_hash(shape: AnyShape) -> str:
    """The hash of everything a shape says. A sync stores it, and writes a shape again only when
    its hash is another one."""
    info = info_of(shape)
    return hash_of(info.id, shape_data(info))


def hash_of(iri: str, data: m.NodeData) -> str:
    return hashlib.sha256(hashed_text(iri, data).encode()).hexdigest()


def hashed_text(iri: str, data: m.NodeData) -> str:
    # The IRI of the shape stands beside the data, not in it.
    keys = {prop.label: _canonical(value, prop) for prop, value in data.values}
    return f'{_ALGORITHM}\n{{"data":{_object(keys)},"iri":{string(iri)}}}'


def _canonical(value: m.Value, prop: PropertyInfo) -> str:
    match value:
        case m.Unset():
            return "null"
        case m.Constant(bool() as truth):
            return "b:true" if truth else "b:false"
        case m.Constant(str() as text):
            return string(text)
        case m.Constant(datetime() as moment):
            return f"d:{date_text(moment)}"
        case m.Constant(TypedLiteral() as literal):
            return f"t:[{string(literal.datatype.id)},{string(literal.text)}]"
        case m.Constant(int() | float() as amount):
            return f"n:{number(amount)}"
        case m.NodeRef(iri):
            return _object({"id": string(iri)})
        case m.ValueList(items):
            texts = [_canonical(item, prop) for item in items]
            if prop.is_list:
                return f"({','.join(texts)})"
            return f"[{','.join(sorted(texts, key=utf16))}]"
        case m.NodeData(shape, id_, values):
            keys = {inner.label: _canonical(item, inner) for inner, item in values}
            if id_ is not None:
                keys["__id"] = string(id_)
            if prop.label not in _SHAPE_NOT_SAID:
                keys["shape"] = f"c:{string(shape or prop.value_shape or '')}"
            return _object(keys)
        case _:
            raise AssertionError(value)


def _object(keys: dict[str, str]) -> str:
    entries = sorted(keys.items(), key=lambda entry: utf16(entry[0]))
    return "{" + ",".join(f"{string(key)}:{text}" for key, text in entries) + "}"
