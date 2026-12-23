package cm.linked.graph;

import java.util.Set;

/** Names of graphs that every dataset understands. They can be read, not written. */
public final class Graphs {

    private static final String BASE = "https://linked.cm/pkg/core/graph/";

    /** The graph that data goes to when nothing says otherwise. */
    public static final String DEFAULT = BASE + "default";

    /** All graphs together. */
    public static final String UNION = BASE + "union";

    /** The ontology graphs of all packages together. */
    public static final String ALL_ONTOLOGIES = BASE + "all-ontologies";

    /** The shapes graphs of all packages together. */
    public static final String ALL_SHAPES = BASE + "all-shapes";

    /** The records of all graphs. */
    public static final String REGISTRY = BASE + "registry";

    private static final Set<String> READ_ONLY = Set.of(DEFAULT, UNION, ALL_ONTOLOGIES, ALL_SHAPES, REGISTRY);

    private Graphs() {}

    /** Whether this is one of the names here. */
    public static boolean isReadOnly(String graph) {
        return READ_ONLY.contains(graph);
    }
}
