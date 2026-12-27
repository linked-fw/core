"""The shapes that shapes are stored with, once they are synced to a store.

They read like any other shape: `NodeShape.select(lambda s: [s.target_class, s.properties.label])`.
To write your own shapes use `linked.sync_shapes()`, not these.
"""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from .nodes import Node
from .ontologies import linked_core, rdf, rdfs, shacl, xsd
from .ontology import OntologyDeclaration
from .properties import Many, One, Ordered, linked_property, literal_property, object_property
from .registry import CORE_PACKAGE, package_named
from .shape import Shape

package_named(CORE_PACKAGE).register_ontologies(
    [
        OntologyDeclaration(
            name="core",
            namespace=linked_core.NAMESPACE,
            terms=linked_core,
            data=["data/core.ttl"],
            suggested_prefix="core",
        )
    ],
    __file__,
)

# The order of these classes is that of the contract: a sync writes them in this order.


class NodeShape(
    Shape,
    package=CORE_PACKAGE,
    target_class=shacl.NodeShape,
    description="Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. "
    "Links to multiple PropertyShapes. (schema, constraint, class validation)",
):
    """A stored shape."""

    properties: Many[PropertyShape] = object_property(path=shacl.property, contains=True)
    description: One[str] = literal_property(path=rdfs.comment)
    type: One[Shape] = object_property(path=rdf.type)  # type: ignore[assignment]  # one, not many
    target_class: One[Shape] = object_property(path=shacl.targetClass)
    target_node: Many[Shape] = object_property(path=shacl.targetNode)
    extends: Many[NodeShape] = object_property(path=linked_core.isExtending)
    closed: One[bool] = literal_property(path=shacl.closed)
    ignored_properties: Ordered[Node] = object_property(path=shacl.ignoredProperties)
    dependent: One[bool] = literal_property(path=linked_core.dependent)
    shared_target_class: One[bool] = literal_property(path=linked_core.sharedTargetClass)
    target_objects_of: Many[Shape] = object_property(path=shacl.targetObjectsOf)
    generated: One[bool] = literal_property(path=linked_core.generated)
    generated_shapes: Many[NodeShape] = object_property(
        path=linked_core.generatedShape, contains=True
    )
    shape_hash: One[str] = literal_property(path=linked_core.shapeHash, datatype=xsd.string)
    class_: One[Shape] = object_property(path=shacl.class_)
    or_shapes: One[Node] = object_property(path=shacl.or_, node_kind=shacl.BlankNodeOrIRI)
    name: One[str] = literal_property(path=shacl.name)
    target_subjects_of: Many[Shape] = object_property(path=shacl.targetSubjectsOf)
    deactivated: One[bool] = literal_property(path=shacl.deactivated)
    message: Many[str] = literal_property(path=shacl.message)
    severity: One[Shape] = object_property(path=shacl.severity)
    and_shapes: One[Node] = object_property(path=shacl.and_, node_kind=shacl.BlankNodeOrIRI)
    xone_shapes: One[Node] = object_property(path=shacl.xone, node_kind=shacl.BlankNodeOrIRI)
    not_shape: One[NodeShape] = object_property(path=shacl.not_)


class PropertyShape(
    Shape,
    package=CORE_PACKAGE,
    target_class=shacl.PropertyShape,
    description="Represents a SHACL PropertyShape; specifies rules for one property of a "
    "NodeShape (path, datatype, cardinality). (validation rule, property constraint)",
):
    """A stored property of a shape."""

    path: One[Node] = object_property(path=shacl.path, node_kind=shacl.BlankNodeOrIRI)
    value_shape: One[NodeShape] = object_property(path=shacl.node)
    node_kind: One[Shape] = object_property(path=shacl.nodeKind)
    datatype: One[Shape] = object_property(path=shacl.datatype)
    max_count: One[int] = literal_property(path=shacl.maxCount)
    min_count: One[int] = literal_property(path=shacl.minCount)
    name: One[str] = literal_property(path=shacl.name)
    description: One[str] = literal_property(path=shacl.description)
    class_: One[Shape] = object_property(path=shacl.class_)
    in_: Ordered[Any] = linked_property(path=shacl.in_)
    equals_constraint: One[Shape] = object_property(path=shacl.equals)
    disjoint: One[Shape] = object_property(path=shacl.disjoint)
    less_than: One[Shape] = object_property(path=shacl.lessThan)
    less_than_or_equals: One[Shape] = object_property(path=shacl.lessThanOrEquals)
    has_value: One[Any] = linked_property(path=shacl.hasValue)
    default_value: One[Any] = linked_property(path=shacl.defaultValue)
    min_inclusive: One[int | float] = literal_property(path=shacl.minInclusive)
    max_inclusive: One[int | float] = literal_property(path=shacl.maxInclusive)
    min_exclusive: One[int | float] = literal_property(path=shacl.minExclusive)
    max_exclusive: One[int | float] = literal_property(path=shacl.maxExclusive)
    min_length: One[int] = literal_property(path=shacl.minLength)
    max_length: One[int] = literal_property(path=shacl.maxLength)
    pattern: One[str] = literal_property(path=shacl.pattern, datatype=xsd.string)
    order: One[int] = literal_property(path=shacl.order)
    group: One[PropertyGroup] = object_property(path=shacl.group)
    display_rank: One[int] = literal_property(path=linked_core.displayRank)
    display_hidden: One[bool] = literal_property(path=linked_core.displayHidden)
    contains: One[bool] = literal_property(path=linked_core.contains)
    qualified_value_shape: One[NodeShape] = object_property(
        path=shacl.qualifiedValueShape, node_kind=shacl.BlankNodeOrIRI
    )
    qualified_max_count: One[int] = literal_property(path=shacl.qualifiedMaxCount)
    deactivated: One[bool] = literal_property(path=shacl.deactivated)
    message: Many[str] = literal_property(path=shacl.message)
    severity: One[Shape] = object_property(path=shacl.severity)
    flags: One[str] = literal_property(path=shacl.flags, datatype=xsd.string)
    language_in: One[List] = object_property(path=shacl.languageIn, contains=True)
    unique_lang: One[bool] = literal_property(path=shacl.uniqueLang)
    qualified_min_count: One[int] = literal_property(path=shacl.qualifiedMinCount)
    properties: Many[PropertyShape] = object_property(path=shacl.property, contains=True)


class List(Shape, package=CORE_PACKAGE, target_class=rdf.List):
    """One cell of a linked list."""

    first: One[Any] = linked_property(path=rdf.first)
    rest: One[List] = object_property(path=rdf.rest, contains=True)


class PathNode(Shape, package=CORE_PACKAGE, target_class=linked_core.PathNode):
    """A step of a stored property path that is no plain IRI."""

    inverse_path: One[Node] = object_property(
        path=shacl.inversePath, node_kind=shacl.BlankNodeOrIRI
    )
    alternative_path: One[PathList] = object_property(
        path=shacl.alternativePath, contains=True, node_kind=shacl.BlankNodeOrIRI
    )
    zero_or_more_path: One[Node] = object_property(
        path=shacl.zeroOrMorePath, node_kind=shacl.BlankNodeOrIRI
    )
    one_or_more_path: One[Node] = object_property(
        path=shacl.oneOrMorePath, node_kind=shacl.BlankNodeOrIRI
    )
    zero_or_one_path: One[Node] = object_property(
        path=shacl.zeroOrOnePath, node_kind=shacl.BlankNodeOrIRI
    )


class PathList(Shape, package=CORE_PACKAGE, target_class=rdf.List, shared_target_class=True):
    """The steps of a stored sequence, or the branches of an alternative."""

    first: One[Node] = object_property(path=rdf.first, node_kind=shacl.BlankNodeOrIRI)
    rest: One[PathList] = object_property(
        path=rdf.rest, contains=True, node_kind=shacl.BlankNodeOrIRI
    )


class PropertyGroup(
    Shape,
    package=CORE_PACKAGE,
    target_class=shacl.PropertyGroup,
    description="Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that "
    "property shapes join through sh:group. (form section, grouping)",
):
    """A group that properties are shown in."""

    description: One[str] = literal_property(path=rdfs.comment)
    order: One[Decimal] = literal_property(path=shacl.order)


class OntologySync(
    Shape,
    package=CORE_PACKAGE,
    target_class=linked_core.OntologySync,
    description="The combined hash of the ontology the 'default' graph mode of ontology sync "
    "last wrote into the default graph. (ontology sync)",
):
    """What core remembers of the ontology it synced last."""

    ontology_hash: One[str] = literal_property(path=linked_core.ontologyHash, datatype=xsd.string)
