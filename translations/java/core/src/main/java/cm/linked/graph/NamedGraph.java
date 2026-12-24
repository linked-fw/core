package cm.linked.graph;

import cm.linked.ontology.LinkedCore;
import cm.linked.ontology.Prov;
import cm.linked.ontology.Sd;
import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.time.Instant;
import java.util.Set;

/** The record of a named graph. */
@LinkedShape(
        targetClass = Sd.NamedGraph,
        description =
                "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)")
public interface NamedGraph extends Shape {

    /** The graph itself: its name is an IRI. */
    @ObjectProperty(path = Sd.name)
    Shape name();

    /** The hash of its content. */
    @LiteralProperty(path = LinkedCore.contentHash, datatype = Xsd.string)
    String contentHash();

    /** Whether the classes in it count as classes everywhere. */
    @LiteralProperty(path = LinkedCore.feedsHierarchy)
    boolean feedsHierarchy();

    /** When it last changed. */
    @LiteralProperty(path = "http://purl.org/dc/terms/modified")
    Instant modified();

    /** Where its content comes from. */
    @LiteralProperty(path = "http://purl.org/dc/terms/source", datatype = Xsd.string)
    Set<String> sources();

    /** Who it is attributed to. */
    @ObjectProperty(path = Prov.wasAttributedTo)
    Shape attributedTo();
}
