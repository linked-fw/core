"""A shape as the data that stores it: a described `NodeShape` (section 21 of the contract)."""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from typing import Any, TypeAlias

from . import _model as m
from ._data import read_data
from .errors import ShapeError
from .lists import rdf_list
from .metadata import PropertyInfo, ShapeInfo
from .metamodel import NodeShape, PathList, PathNode, PropertyShape
from .nodes import Node
from .ontologies import rdf
from .paths import Path, PathOperation, step_iri
from .shape import Shape, ShapeMeta

#: A shape class, or metadata that was made as data.
AnyShape: TypeAlias = "type[Shape] | ShapeInfo"


def info_of(shape: AnyShape) -> ShapeInfo:
    info = shape.__shape__ if isinstance(shape, ShapeMeta) else shape
    if not isinstance(info, ShapeInfo) or not info.id:
        raise ShapeError(f"a shape class or a ShapeInfo with an id is needed, got {shape!r}")
    return info


def shape_data(shape: ShapeInfo, *, generated: bool = True) -> m.NodeData:
    """The checked data of a shape; with the shapes generated from it, unless told otherwise."""
    constraints = tuple(single_owner_shapes(shape)) if generated else ()
    description = _given(
        NodeShape,
        id=shape.id,
        target_class=shape.target_class,
        description=shape.description or None,
        extends=_node(shape.parent.id if shape.parent else None),
        dependent=shape.dependent or None,
        shared_target_class=shape.shared_target_class or None,
        closed=shape.closed,
        ignored_properties=shape.ignored_properties or None,
        name=shape.display_name or None,
        target_subjects_of=shape.target_subjects_of or None,
        deactivated=shape.deactivated,
        message=shape.message or None,
        severity=shape.severity,
        and_shapes=_shape_list(shape.and_shapes, f"{shape.id}.and"),
        xone_shapes=_shape_list(shape.xone_shapes, f"{shape.id}.xone"),
        not_shape=_node(shape.not_shape),
        properties=[_property(shape, prop) for prop in shape.properties],
        generated_shapes=constraints or None,
    )
    return checked(description)


def checked(description: Shape) -> m.NodeData:
    return read_data(description, complete=True)


def _property(shape: ShapeInfo, prop: PropertyInfo) -> Any:
    iri = f"{shape.id}.{prop.label}"
    language_in = prop.language_in
    return _given(
        PropertyShape,
        id=iri,
        path=_path(prop.path),
        label=prop.label,
        node_kind=prop.node_kind,
        datatype=prop.datatype,
        min_count=prop.min_count,
        max_count=prop.max_count,
        name=prop.name or None,
        description=prop.description or None,
        order=prop.order,
        group=prop.group,
        display_rank=prop.display_rank,
        display_hidden=prop.display_hidden,
        class_=prop.class_,
        in_=prop.in_,
        equals_constraint=prop.equals,
        disjoint=prop.disjoint,
        less_than=prop.less_than,
        less_than_or_equals=prop.less_than_or_equals,
        min_inclusive=prop.min_inclusive,
        max_inclusive=prop.max_inclusive,
        min_exclusive=prop.min_exclusive,
        max_exclusive=prop.max_exclusive,
        min_length=prop.min_length,
        max_length=prop.max_length,
        pattern=prop.pattern_source,
        has_value=prop.has_value,
        default_value=prop.default_value,
        value_shape=_node(prop.value_shape),
        contains=prop.contains or None,
        flags=prop.shacl_flags or None,
        language_in=None
        if language_in is None
        else rdf_list(language_in, base=f"{iri}.languageIn"),
        unique_lang=prop.unique_lang,
        qualified_min_count=prop.qualified_min_count,
        deactivated=prop.deactivated,
        message=prop.message or None,
        severity=prop.severity,
        properties=[Node(id_) for id_ in prop.properties] or None,
    )


def _given(kind: Any, **values: Any) -> Any:
    return kind(**{name: value for name, value in values.items() if value is not None})


def _node(iri: str | None) -> Node | None:
    return None if iri is None else Node(iri)


def _shape_list(iris: Iterable[str], base: str) -> Shape | Node | None:
    nodes = [Node(iri) for iri in iris]
    return rdf_list(nodes, base=base) if nodes else None


# --- paths


def _path(path: Path) -> Shape | Node:
    if not isinstance(path, PathOperation):
        return Node(step_iri(path))
    if path.operator == "negatedPropertySet":
        raise ShapeError("SHACL has no form for a property path with `!`, so it cannot be written")
    if len(path.operands) == 1 and path.operator in ("seq", "alt"):
        return _path(path.operands[0])
    if path.operator == "seq":
        listed: Shape = _path_list(path.operands)
        return listed
    if path.operator == "alt":
        return PathNode(alternative_path=_path_list(path.operands))
    operand: Any = _path(path.operands[0])
    match path.operator:
        case "inv":
            return PathNode(inverse_path=operand)
        case "zeroOrMore":
            return PathNode(zero_or_more_path=operand)
        case "oneOrMore":
            return PathNode(one_or_more_path=operand)
        case _:
            return PathNode(zero_or_one_path=operand)


def _path_list(steps: Iterable[Path]) -> Any:
    cells: Any = rdf.nil
    for step in reversed(tuple(steps)):
        cells = PathList(first=_path(step), rest=cells)  # type: ignore[arg-type]
    return cells


# --- the shapes a sync adds


def single_owner_shapes(shape: ShapeInfo) -> Iterator[NodeShape]:
    """An owned node has one owner: a shape that says so for each own property that owns its
    values by a plain path. Without a target class the owners cannot be named."""
    if shape.target_class is None:
        return
    for prop in shape.properties:
        if not prop.contains or not prop.value_shape or isinstance(prop.path, PathOperation):
            continue
        iri = f"{shape.id}.{prop.label}.singleOwner"
        predicate = Node(step_iri(prop.path))
        owners: Any = PropertyShape(
            id=f"{iri}.owners",
            label="owners",
            path=PathNode(inverse_path=predicate),  # type: ignore[arg-type]
            qualified_value_shape=NodeShape(class_=shape.target_class),
            qualified_max_count=1,
        )
        yield NodeShape(id=iri, generated=True, target_objects_of=[predicate], properties=[owners])
