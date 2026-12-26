package cm.linked.shacl;

import cm.linked.ontology.LinkedCore;
import cm.linked.ontology.Rdf;
import cm.linked.ontology.Rdfs;
import cm.linked.ontology.Shacl;
import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.NodeKind;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.util.List;
import java.util.Set;

/** A shape, as data. */
@LinkedShape(
        targetClass = Shacl.NodeShape,
        description =
                "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)")
public interface NodeShape extends Shape {

    /** The properties the shape declares. */
    @ObjectProperty(path = Shacl.property, contains = true)
    Set<PropertyShape> properties();

    /** What the shape describes. */
    @LiteralProperty(path = Rdfs.comment)
    String description();

    /** The class of the node. */
    @Override
    @ObjectProperty(path = Rdf.type, maxCount = 1)
    Set<Shape> type();

    /** The class whose nodes the shape is about. */
    @ObjectProperty(path = Shacl.targetClass, anyShape = true)
    Shape targetClass();

    /** Nodes the shape is about. */
    @ObjectProperty(path = Shacl.targetNode, anyShape = true)
    Set<Shape> targetNode();

    /** The shape this one extends. The JSON calls it {@code extends}, which is a reserved word in Java. */
    @ObjectProperty(label = "extends", path = LinkedCore.isExtending)
    Set<NodeShape> superShapes();

    /** Whether nodes may have no properties but the declared ones. */
    @LiteralProperty(path = Shacl.closed)
    Boolean closed();

    /** Properties that a closed shape allows nevertheless. */
    @ObjectProperty(path = Shacl.ignoredProperties)
    List<Shape> ignoredProperties();

    /** Whether nodes exist only as part of the node that owns them. */
    @LiteralProperty(path = LinkedCore.dependent)
    Boolean dependent();

    /** Whether other shapes describe nodes of the same class on purpose. */
    @LiteralProperty(path = LinkedCore.sharedTargetClass)
    Boolean sharedTargetClass();

    /** Properties whose values the shape is about. */
    @ObjectProperty(path = Shacl.targetObjectsOf, anyShape = true)
    Set<Shape> targetObjectsOf();

    /** Whether the shape was generated from another one. */
    @LiteralProperty(path = LinkedCore.generated)
    Boolean generated();

    /** The shapes generated from this one. */
    @ObjectProperty(path = LinkedCore.generatedShape, contains = true)
    Set<NodeShape> generatedShapes();

    /** The hash of the shape as it was stored. */
    @LiteralProperty(path = LinkedCore.shapeHash, datatype = Xsd.string)
    String shapeHash();

    /** The class the node belongs to. The JSON calls it {@code class}, which is a reserved word in Java. */
    @ObjectProperty(label = "class", path = Shacl.class_, anyShape = true)
    Shape valueClass();

    /** A list of shapes of which a node has at least one. */
    @ObjectProperty(path = Shacl.or, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape orShapes();

    /** The name for people. */
    @LiteralProperty(path = Shacl.name)
    String name();

    /** Properties whose subjects the shape is about. */
    @ObjectProperty(path = Shacl.targetSubjectsOf, anyShape = true)
    Set<Shape> targetSubjectsOf();

    /** Whether nodes are not checked. */
    @LiteralProperty(path = Shacl.deactivated)
    Boolean deactivated();

    /** What to say about a node that does not fit. */
    @LiteralProperty(path = Shacl.message)
    Set<String> message();

    /** How bad it is when a node does not fit. */
    @ObjectProperty(path = Shacl.severity, anyShape = true)
    Shape severity();

    /** A list of shapes that a node has all of. */
    @ObjectProperty(path = Shacl.and, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape andShapes();

    /** A list of shapes of which a node has exactly one. */
    @ObjectProperty(path = Shacl.xone, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape xoneShapes();

    /** A shape that a node does not have. */
    @ObjectProperty(path = Shacl.not)
    NodeShape notShape();
}
