"""The hash of a shape. A case gives the data that is hashed."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fixtures.field_notes import Route
from fixtures.shapes_layer import SHAPES
from linked import (
    Node,
    PropertyInfo,
    Shape,
    metamodel,
    named_graphs,
    rdf_list,
)
from linked import _model as m
from linked._data import read_data
from linked._shape_data import info_of, shape_data
from linked._values import constant

from . import cases

T = "https://example.org/T"
Hashed = tuple[str, m.NodeData]


def of(shape: Any) -> Hashed:
    info = info_of(shape)
    return info.id, shape_data(info)


def plain(**keys: Any) -> Hashed:
    """Data with any keys at all."""
    return T, _node(keys)


def _node(keys: dict[str, Any]) -> m.NodeData:
    id_ = keys.pop("__id", None)
    return m.NodeData(None, id_, tuple((_property(key), _value(keys[key])) for key in keys))


def _property(label: str) -> PropertyInfo:
    is_list = label in ("in", "ignoredProperties")
    return PropertyInfo(id=label, label=label, path=Node(f"x:{label}"), is_list=is_list)


def _value(value: Any) -> m.Value:
    match value:
        case None:
            return m.Unset()
        case list():
            return m.ValueList(tuple(map(_value, value)))
        case dict():
            return _node(dict(value))
        case Node(iri):
            return m.NodeRef(iri)
        case Shape():
            return read_data(value, complete=True)
        case m.NodeData():
            return value
        case _:
            return constant(value)


def described(key: str, value: Shape) -> Hashed:
    """Data with one described node, which says its shape."""
    data = read_data(value, complete=True)
    return plain(**{key: m.NodeData(type(value).__iri__, data.id, data.values)})


BUILT_IN = (
    *(Shape, metamodel.NodeShape, metamodel.PropertyShape, metamodel.List),
    *(metamodel.PathNode, metamodel.PathList, metamodel.PropertyGroup, metamodel.OntologySync),
    *(named_graphs.NamedGraph, named_graphs.OntologyGraph, named_graphs.ShapesGraph),
    *(named_graphs.ComponentsGraph, named_graphs.DraftGraph),
)

cases(
    "shape-hash.shapes",
    {
        info_of(shape).name: lambda shape=shape: of(shape)
        for shape in SHAPES
        if info_of(shape).package != "@_linked/core" and shape is not Route
    }
    | {f"core-{shape.__shape__.name}": lambda shape=shape: of(shape) for shape in BUILT_IN},
)

cases(
    "shape-hash.values",
    {
        "empty": lambda: plain(),
        "strings": lambda: plain(name='a "b"\n\\ é ☕ 🎉 \u2028 \u0001'),
        "numbers": lambda: plain(a=0, b=-0.0, c=1.5, d=1e21, e=1e-7, f=-3, g=100),
        "booleans": lambda: plain(closed=True, deactivated=False),
        "dates": lambda: plain(defaultValue=datetime(2024, 2, 29, 10, tzinfo=UTC)),
        "nothing": lambda: plain(a=None, c=[None, None]),
        "keys": lambda: plain(**{"b": 1, "a": 1, "B": 1, "_": 1, "ab": 1, "\uffee": 1, "🎉": 1}),
        "sets": lambda: plain(
            message=["b", "a", "b"],
            targetSubjectsOf=[Node("x:2"), Node("x:1")],
            mixed=[10, 9, "9", True],
        ),
        "ordered": lambda: plain(
            ignoredProperties=[Node("x:2"), Node("x:1")],
            properties=[{"__id": "x:p", "in": ["b", "a", "b", 1]}],
        ),
        "shapes": lambda: described(
            "path",
            metamodel.PathNode(inverse_path=Node("x:p")),
        ),
        "cells": lambda: described(
            "andShapes",
            rdf_list([Node("x:2"), Node("x:1")], base="x:s.and"),  # type: ignore[arg-type]
        ),
    },
)
