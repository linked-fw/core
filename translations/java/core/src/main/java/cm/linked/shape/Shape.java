package cm.linked.shape;

import java.util.Set;

/**
 * The root of all shapes: what every node has. Shape interfaces extend it, or another shape.
 *
 * <p>Its query model, {@link Shape_}, asks about and deletes nodes of any shape.
 */
@LinkedShape
public interface Shape {

    /** The package of the shapes that come with the library. */
    PackageInfo PACKAGE = new PackageInfo("@_linked/core");

    /** The label of the node. */
    @Property(path = "http://www.w3.org/2000/01/rdf-schema#label")
    String label();

    /** The classes of the node, as nodes with properties of their own. */
    @Property(path = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type")
    Set<Shape> type();
}
