package cm.linked.shacl;

import cm.linked.ontology.LinkedCore;
import cm.linked.ontology.Shacl;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;

/** A step of a property path that is no plain property: an inverse, a choice or a repetition. */
@LinkedShape(targetClass = LinkedCore.PathNode)
public interface PathNode extends Shape {

    /** A path walked backwards. */
    @ObjectProperty(path = Shacl.inversePath, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape inversePath();

    /** Any of several paths. */
    @ObjectProperty(path = Shacl.alternativePath, nodeKind = NodeKind.BLANK_NODE_OR_IRI, contains = true)
    PathList alternativePath();

    /** A path walked any number of times, or not at all. */
    @ObjectProperty(path = Shacl.zeroOrMorePath, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape zeroOrMorePath();

    /** A path walked at least once. */
    @ObjectProperty(path = Shacl.oneOrMorePath, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape oneOrMorePath();

    /** A path walked once or not at all. */
    @ObjectProperty(path = Shacl.zeroOrOnePath, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape zeroOrOnePath();
}
