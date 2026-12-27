package cm.linked.ontology;

import java.util.Set;

/** Names of graphs that every dataset understands. They can be read, not written. */
public final class Graphs {

    private static final String BASE = "https://linked.cm/pkg/core/graph/";

    /** The graph that data goes to when nothing says otherwise. */
    public static final String default_ = BASE + "default";

    /** All graphs together. */
    public static final String union = BASE + "union";

    /** The ontology graphs of all packages together. */
    public static final String allOntologies = BASE + "all-ontologies";

    /** The shapes graphs of all packages together. */
    public static final String allShapes = BASE + "all-shapes";

    /** The records of all graphs. */
    public static final String registry = BASE + "registry";

    private static final Set<String> READ_ONLY = Set.of(default_, union, allOntologies, allShapes, registry);

    private Graphs() {}

    /** Whether this is one of the names here. */
    public static boolean isReadOnly(String graph) {
        return READ_ONLY.contains(graph);
    }
}
