package cm.linked.graph;

import cm.linked.ontology.LinkedCore;
import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;

/** The record of the graph that holds the components of a package. */
@LinkedShape(
        targetClass = LinkedCore.ComponentsGraph,
        description = "The registry record of a package's component index graph. (graph registry, components graph)")
public interface ComponentsGraph extends NamedGraph {
    /** The name of the package. The JSON calls it {@code package}, which is a reserved word in Java. */
    @LiteralProperty(label = "package", path = LinkedCore.package_, datatype = Xsd.string)
    String packageName();

    /** The version of the package. */
    @LiteralProperty(path = LinkedCore.version, datatype = Xsd.string)
    String version();

    /** The commit the components were read from. */
    @LiteralProperty(path = LinkedCore.commit, datatype = Xsd.string)
    String commit();
}
