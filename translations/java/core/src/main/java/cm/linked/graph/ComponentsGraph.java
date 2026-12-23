package cm.linked.graph;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.XSD;

/** The record of the graph that holds the components of a package. */
@LinkedShape(
        targetClass = "https://linked.cm/ont/core/ComponentsGraph",
        description = "The registry record of a package's component index graph. (graph registry, components graph)")
public interface ComponentsGraph extends NamedGraph {
    /** The name of the package. The JSON calls it {@code package}, which is a reserved word in Java. */
    @Property(label = "package", path = "https://linked.cm/ont/core/package", datatype = XSD.STRING)
    String packageName();

    /** The version of the package. */
    @Property(path = "https://linked.cm/ont/core/version", datatype = XSD.STRING)
    String version();

    /** The commit the components were read from. */
    @Property(path = "https://linked.cm/ont/core/commit", datatype = XSD.STRING)
    String commit();
}
