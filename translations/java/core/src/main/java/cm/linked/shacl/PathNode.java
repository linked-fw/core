package cm.linked.shacl;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;

/** A step of a property path that is no plain property: an inverse, a choice or a repetition. */
@LinkedShape(targetClass = "https://linked.cm/ont/core/PathNode")
public interface PathNode extends Shape {

    /** A path walked backwards. */
    @Property(path = "http://www.w3.org/ns/shacl#inversePath", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape inversePath();

    /** Any of several paths. */
    @Property(path = "http://www.w3.org/ns/shacl#alternativePath", nodeKind = NodeKind.BLANK_NODE_OR_IRI, owned = true)
    PathList alternativePath();

    /** A path walked any number of times, or not at all. */
    @Property(path = "http://www.w3.org/ns/shacl#zeroOrMorePath", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape zeroOrMorePath();

    /** A path walked at least once. */
    @Property(path = "http://www.w3.org/ns/shacl#oneOrMorePath", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape oneOrMorePath();

    /** A path walked once or not at all. */
    @Property(path = "http://www.w3.org/ns/shacl#zeroOrOnePath", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape zeroOrOnePath();
}
