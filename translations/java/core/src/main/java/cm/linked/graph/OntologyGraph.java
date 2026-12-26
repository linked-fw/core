package cm.linked.graph;

import cm.linked.ontology.LinkedCore;
import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import java.util.Set;

/** The record of the graph that holds the ontology of a package. */
@LinkedShape(
        targetClass = LinkedCore.OntologyGraph,
        description = "The registry record of a package's ontology graph. (graph registry, ontology graph)")
public interface OntologyGraph extends NamedGraph {
    /** The name of the package. The JSON calls it {@code package}, which is a reserved word in Java. */
    @LiteralProperty(label = "package", path = LinkedCore.package_, datatype = Xsd.string)
    String packageName();

    /** The version of the package. */
    @LiteralProperty(path = LinkedCore.version, datatype = Xsd.string)
    String version();

    /** The hashes of the package's files. */
    @LiteralProperty(path = LinkedCore.packageHash, datatype = Xsd.string)
    Set<String> packageHashes();
}
