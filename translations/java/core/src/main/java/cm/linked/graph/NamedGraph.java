package cm.linked.graph;

import cm.linked.XSD;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.time.Instant;
import java.util.Set;

/** The record of a named graph. */
@LinkedShape(
        targetClass = "http://www.w3.org/ns/sparql-service-description#NamedGraph",
        description =
                "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)")
public interface NamedGraph extends Shape {

    /** The graph itself: its name is an IRI. */
    @Property(path = "http://www.w3.org/ns/sparql-service-description#name")
    Shape name();

    /** The hash of its content. */
    @Property(path = "https://linked.cm/ont/core/contentHash", datatype = XSD.STRING)
    String contentHash();

    /** Whether the classes in it count as classes everywhere. */
    @Property(path = "https://linked.cm/ont/core/feedsHierarchy")
    boolean feedsHierarchy();

    /** When it last changed. */
    @Property(path = "http://purl.org/dc/terms/modified")
    Instant modified();

    /** Where its content comes from. */
    @Property(path = "http://purl.org/dc/terms/source", datatype = XSD.STRING)
    Set<String> sources();

    /** Who it is attributed to. */
    @Property(path = "http://www.w3.org/ns/prov#wasAttributedTo")
    Shape attributedTo();
}
