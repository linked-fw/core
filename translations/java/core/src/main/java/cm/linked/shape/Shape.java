package cm.linked.shape;

import cm.linked.ontology.Rdf;
import cm.linked.ontology.Rdfs;
import cm.linked.query.NodeReference;
import java.util.Set;

/**
 * The root of all shapes: what every node has. Shape interfaces extend it, or another shape.
 *
 * <p>A node of an answer is one: {@code Person moa = Person_.select(p -> p.name).forId(id).exec().get()}. It has what was
 * selected, and refuses to give anything else. It stands for the node in other queries too: {@code Person_.delete(moa)}.
 *
 * <p>Its query model, {@link Shape_}, asks about and deletes nodes of any shape.
 */
@LinkedShape
public interface Shape extends NodeReference {

    /** The package of the shapes that come with the library. */
    PackageInfo PACKAGE = new PackageInfo("@_linked/core");

    /** The id of the node, normally an IRI. */
    String id();

    /** The label of the node. */
    @LiteralProperty(path = Rdfs.label)
    String label();

    /** The classes of the node, as nodes with properties of their own. */
    @ObjectProperty(path = Rdf.type)
    Set<Shape> type();
}
