"""The shapes that shapes are stored with, once they are synced to a store.

They read like any other: `NodeShape.select(NodeShape.target_class, NodeShape.properties.label)`.
To write your own shapes use `linked.sync_shapes()`, not these.
"""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from .nodes import Namespace, Node, rdf, rdfs, sh, xsd
from .properties import Many, One, Ordered, prop
from .registry import CORE_PACKAGE
from .shape import Shape

core = Namespace("https://linked.cm/ont/core/")


# The order of these classes is that of the contract: a sync writes them in this order.


class NodeShape(
    Shape,
    package=CORE_PACKAGE,
    target_class=sh.NodeShape,
    description="Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. "
    "Links to multiple PropertyShapes. (schema, constraint, class validation)",
):
    """A stored shape."""

    properties: Many[PropertyShape] = prop(sh.property, owned=True)
    description: One[str] = prop(rdfs.comment)
    type: One[Shape] = prop(rdf.type)  # type: ignore[assignment]  # one, not many
    target_class: One[Shape] = prop(sh.targetClass)
    target_node: Many[Shape] = prop(sh.targetNode)
    extends: Many[NodeShape] = prop(core.isExtending)
    closed: One[bool] = prop(sh.closed)
    ignored_properties: Ordered[Node] = prop(sh.ignoredProperties)
    dependent: One[bool] = prop(core.dependent)
    shared_target_class: One[bool] = prop(core.sharedTargetClass)
    target_objects_of: Many[Shape] = prop(sh.targetObjectsOf)
    generated: One[bool] = prop(core.generated)
    generated_shapes: Many[NodeShape] = prop(core.generatedShape, owned=True)
    shape_hash: One[str] = prop(core.shapeHash, datatype=xsd.string)
    class_: One[Shape] = prop(sh["class"])
    or_shapes: One[Node] = prop(sh["or"], node_kind=sh.BlankNodeOrIRI)
    name: One[str] = prop(sh.name)
    target_subjects_of: Many[Shape] = prop(sh.targetSubjectsOf)
    deactivated: One[bool] = prop(sh.deactivated)
    message: Many[str] = prop(sh.message)
    severity: One[Shape] = prop(sh.severity)
    and_shapes: One[Node] = prop(sh["and"], node_kind=sh.BlankNodeOrIRI)
    xone_shapes: One[Node] = prop(sh.xone, node_kind=sh.BlankNodeOrIRI)
    not_shape: One[NodeShape] = prop(sh["not"])


class PropertyShape(
    Shape,
    package=CORE_PACKAGE,
    target_class=sh.PropertyShape,
    description="Represents a SHACL PropertyShape; specifies rules for one property of a "
    "NodeShape (path, datatype, cardinality). (validation rule, property constraint)",
):
    """A stored property of a shape."""

    path: One[Node] = prop(sh.path, node_kind=sh.BlankNodeOrIRI)
    value_shape: One[NodeShape] = prop(sh.node)
    node_kind: One[Shape] = prop(sh.nodeKind)
    datatype: One[Shape] = prop(sh.datatype)
    max_count: One[int] = prop(sh.maxCount)
    min_count: One[int] = prop(sh.minCount)
    name: One[str] = prop(sh.name)
    description: One[str] = prop(sh.description)
    class_: One[Shape] = prop(sh["class"])
    one_of: Ordered[Any] = prop(sh["in"], label="in")
    equals_constraint: One[Shape] = prop(sh.equals)
    disjoint: One[Shape] = prop(sh.disjoint)
    less_than: One[Shape] = prop(sh.lessThan)
    less_than_or_equals: One[Shape] = prop(sh.lessThanOrEquals)
    has_value: One[Any] = prop(sh.hasValue)
    default_value: One[Any] = prop(sh.defaultValue)
    min_inclusive: One[int | float] = prop(sh.minInclusive)
    max_inclusive: One[int | float] = prop(sh.maxInclusive)
    min_exclusive: One[int | float] = prop(sh.minExclusive)
    max_exclusive: One[int | float] = prop(sh.maxExclusive)
    min_length: One[int] = prop(sh.minLength)
    max_length: One[int] = prop(sh.maxLength)
    pattern: One[str] = prop(sh.pattern, datatype=xsd.string)
    order: One[int] = prop(sh.order)
    group: One[PropertyGroup] = prop(sh.group)
    display_rank: One[int] = prop(core.displayRank)
    display_hidden: One[bool] = prop(core.displayHidden)
    contains: One[bool] = prop(core.contains)
    qualified_value_shape: One[NodeShape] = prop(
        sh.qualifiedValueShape, node_kind=sh.BlankNodeOrIRI
    )
    qualified_max_count: One[int] = prop(sh.qualifiedMaxCount)
    deactivated: One[bool] = prop(sh.deactivated)
    message: Many[str] = prop(sh.message)
    severity: One[Shape] = prop(sh.severity)
    flags: One[str] = prop(sh.flags, datatype=xsd.string)
    language_in: One[List] = prop(sh.languageIn, owned=True)
    unique_lang: One[bool] = prop(sh.uniqueLang)
    qualified_min_count: One[int] = prop(sh.qualifiedMinCount)
    properties: Many[PropertyShape] = prop(sh.property, owned=True)


class List(Shape, package=CORE_PACKAGE, target_class=rdf.List):
    """One cell of a linked list."""

    first: One[Any] = prop(rdf.first)
    rest: One[List] = prop(rdf.rest, owned=True)


class PathNode(Shape, package=CORE_PACKAGE, target_class=core.PathNode):
    """A step of a stored property path that is no plain IRI."""

    inverse_path: One[Node] = prop(sh.inversePath, node_kind=sh.BlankNodeOrIRI)
    alternative_path: One[PathList] = prop(
        sh.alternativePath, owned=True, node_kind=sh.BlankNodeOrIRI
    )
    zero_or_more_path: One[Node] = prop(sh.zeroOrMorePath, node_kind=sh.BlankNodeOrIRI)
    one_or_more_path: One[Node] = prop(sh.oneOrMorePath, node_kind=sh.BlankNodeOrIRI)
    zero_or_one_path: One[Node] = prop(sh.zeroOrOnePath, node_kind=sh.BlankNodeOrIRI)


class PathList(Shape, package=CORE_PACKAGE, target_class=rdf.List, shared_target_class=True):
    """The steps of a stored sequence, or the branches of an alternative."""

    first: One[Node] = prop(rdf.first, node_kind=sh.BlankNodeOrIRI)
    rest: One[PathList] = prop(rdf.rest, owned=True, node_kind=sh.BlankNodeOrIRI)


class PropertyGroup(
    Shape,
    package=CORE_PACKAGE,
    target_class=sh.PropertyGroup,
    description="Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that "
    "property shapes join through sh:group. (form section, grouping)",
):
    """A group that properties are shown in."""

    description: One[str] = prop(rdfs.comment)
    order: One[Decimal] = prop(sh.order)


class OntologySync(
    Shape,
    package=CORE_PACKAGE,
    target_class=core.OntologySync,
    description="The combined hash of the ontology the 'default' graph mode of ontology sync "
    "last wrote into the default graph. (ontology sync)",
):
    """What core remembers of the ontology it synced last."""

    ontology_hash: One[str] = prop(core.ontologyHash, datatype=xsd.string)
