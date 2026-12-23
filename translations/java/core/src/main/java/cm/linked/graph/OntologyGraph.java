package cm.linked.graph;

import cm.linked.XSD;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import java.util.Set;

/** The record of the graph that holds the ontology of a package. */
@LinkedShape(
        targetClass = "https://linked.cm/ont/core/OntologyGraph",
        description = "The registry record of a package's ontology graph. (graph registry, ontology graph)")
public interface OntologyGraph extends NamedGraph {
    /** The name of the package. The JSON calls it {@code package}, which is a reserved word in Java. */
    @Property(label = "package", path = "https://linked.cm/ont/core/package", datatype = XSD.STRING)
    String packageName();

    /** The version of the package. */
    @Property(path = "https://linked.cm/ont/core/version", datatype = XSD.STRING)
    String version();

    /** The hashes of the package's files. */
    @Property(path = "https://linked.cm/ont/core/packageHash", datatype = XSD.STRING)
    Set<String> packageHashes();
}
