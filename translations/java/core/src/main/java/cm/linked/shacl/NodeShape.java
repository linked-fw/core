package cm.linked.shacl;

import cm.linked.XSD;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.List;
import java.util.Set;

/** A shape, as data. */
@LinkedShape(
        targetClass = "http://www.w3.org/ns/shacl#NodeShape",
        description =
                "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)")
public interface NodeShape extends Shape {

    /** The properties the shape declares. */
    @Property(path = "http://www.w3.org/ns/shacl#property", owned = true)
    Set<PropertyShape> properties();

    /** What the shape describes. */
    @Property(path = "http://www.w3.org/2000/01/rdf-schema#comment")
    String description();

    /** The class of the node. */
    @Override
    @Property(path = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type", maxCount = 1)
    Set<Shape> type();

    /** The class whose nodes the shape is about. */
    @Property(path = "http://www.w3.org/ns/shacl#targetClass", anyShape = true)
    Shape targetClass();

    /** Nodes the shape is about. */
    @Property(path = "http://www.w3.org/ns/shacl#targetNode", anyShape = true)
    Set<Shape> targetNode();

    /** The shape this one extends. The JSON calls it {@code extends}, which is a reserved word in Java. */
    @Property(label = "extends", path = "https://linked.cm/ont/core/isExtending")
    Set<NodeShape> superShapes();

    /** Whether nodes may have no properties but the declared ones. */
    @Property(path = "http://www.w3.org/ns/shacl#closed")
    Boolean closed();

    /** Properties that a closed shape allows nevertheless. */
    @Property(path = "http://www.w3.org/ns/shacl#ignoredProperties")
    List<Shape> ignoredProperties();

    /** Whether nodes exist only as part of the node that owns them. */
    @Property(path = "https://linked.cm/ont/core/dependent")
    Boolean dependent();

    /** Whether other shapes describe nodes of the same class on purpose. */
    @Property(path = "https://linked.cm/ont/core/sharedTargetClass")
    Boolean sharedTargetClass();

    /** Properties whose values the shape is about. */
    @Property(path = "http://www.w3.org/ns/shacl#targetObjectsOf", anyShape = true)
    Set<Shape> targetObjectsOf();

    /** Whether the shape was generated from another one. */
    @Property(path = "https://linked.cm/ont/core/generated")
    Boolean generated();

    /** The shapes generated from this one. */
    @Property(path = "https://linked.cm/ont/core/generatedShape", owned = true)
    Set<NodeShape> generatedShapes();

    /** The hash of the shape as it was stored. */
    @Property(path = "https://linked.cm/ont/core/shapeHash", datatype = XSD.STRING)
    String shapeHash();

    /** The class the node belongs to. The JSON calls it {@code class}, which is a reserved word in Java. */
    @Property(label = "class", path = "http://www.w3.org/ns/shacl#class", anyShape = true)
    Shape valueClass();

    /** A list of shapes of which a node has at least one. */
    @Property(path = "http://www.w3.org/ns/shacl#or", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape orShapes();

    /** The name for people. */
    @Property(path = "http://www.w3.org/ns/shacl#name")
    String name();

    /** Properties whose subjects the shape is about. */
    @Property(path = "http://www.w3.org/ns/shacl#targetSubjectsOf", anyShape = true)
    Set<Shape> targetSubjectsOf();

    /** Whether nodes are not checked. */
    @Property(path = "http://www.w3.org/ns/shacl#deactivated")
    Boolean deactivated();

    /** What to say about a node that does not fit. */
    @Property(path = "http://www.w3.org/ns/shacl#message")
    Set<String> message();

    /** How bad it is when a node does not fit. */
    @Property(path = "http://www.w3.org/ns/shacl#severity", anyShape = true)
    Shape severity();

    /** A list of shapes that a node has all of. */
    @Property(path = "http://www.w3.org/ns/shacl#and", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape andShapes();

    /** A list of shapes of which a node has exactly one. */
    @Property(path = "http://www.w3.org/ns/shacl#xone", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape xoneShapes();

    /** A shape that a node does not have. */
    @Property(path = "http://www.w3.org/ns/shacl#not")
    NodeShape notShape();
}
