package cm.linked.shacl;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;

/** One cell of a list of property paths. */
@LinkedShape(targetClass = "http://www.w3.org/1999/02/22-rdf-syntax-ns#List", sharedTargetClass = true)
public interface PathList extends Shape {

    /** The path in this cell. */
    @Property(path = "http://www.w3.org/1999/02/22-rdf-syntax-ns#first", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape first();

    /** The rest of the list. */
    @Property(
            path = "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest",
            nodeKind = NodeKind.BLANK_NODE_OR_IRI,
            owned = true)
    PathList rest();
}
