package cm.linked.shacl;

import cm.linked.ontology.Rdf;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;

/** One cell of a list of property paths. */
@LinkedShape(targetClass = Rdf.List, sharedTargetClass = true)
public interface PathList extends Shape {

    /** The path in this cell. */
    @ObjectProperty(path = Rdf.first, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape first();

    /** The rest of the list. */
    @ObjectProperty(path = Rdf.rest, nodeKind = NodeKind.BLANK_NODE_OR_IRI, contains = true)
    PathList rest();
}
