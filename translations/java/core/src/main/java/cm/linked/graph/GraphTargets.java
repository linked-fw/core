package cm.linked.graph;

import cm.linked.ontology.Graphs;
import cm.linked.wire.Json;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

/**
 * Where the ontologies and the shapes of packages are kept. It is one setting of the process, and the data server and the
 * applications that sync into it need the same. Say it once at the start, or leave it as it is: a graph for each package.
 *
 * <pre>{@code
 * GraphTargets.set(GraphTargets.fromEnvironment(System.getenv()));
 * }</pre>
 *
 * <p>Each of the two is {@link #PACKAGE}, {@link #DEFAULT} or the absolute IRI of one graph for all packages.
 *
 * @param ontologyGraph where the ontologies are
 * @param shapeGraph where the shapes are
 */
public record GraphTargets(String ontologyGraph, String shapeGraph) {

    /** A graph for each package. */
    public static final String PACKAGE = "package";

    /** The default graph of the dataset. */
    public static final String DEFAULT = "default";

    private static final String ONTOLOGY_VARIABLE = "LINKED_ONTOLOGY_GRAPH";
    private static final String SHAPE_VARIABLE = "LINKED_SHAPE_GRAPH";
    private static final Pattern IRI = Pattern.compile("[A-Za-z][A-Za-z0-9+.-]*:[^\\x00-\\x20<>\"{}|^`\\\\]+");
    private static final Pattern OF_A_PACKAGE = Pattern.compile("/pkg/[^/]+/graph/(?:ontology|shapes)$");

    private static final GraphTargets PACKAGES = new GraphTargets(PACKAGE, PACKAGE);
    private static volatile GraphTargets current = PACKAGES;

    /**
     * Checks both.
     *
     * @throws IllegalArgumentException when one is neither of the words nor an IRI that a graph can have, or both are the
     *     same IRI: each graph is replaced as a whole
     */
    public GraphTargets {
        check("ontologyGraph", ontologyGraph, "");
        check("shapeGraph", shapeGraph, "");
        if (ontologyGraph.equals(shapeGraph) && isShared(shapeGraph)) {
            throw new IllegalArgumentException("ontologyGraph and shapeGraph both name <" + shapeGraph
                    + ">: the ontology data and the shapes each need a graph of their own (each is rebuilt whole).");
        }
    }

    /**
     * What the variables {@code LINKED_ONTOLOGY_GRAPH} and {@code LINKED_SHAPE_GRAPH} say. One that is not set or empty
     * means a graph for each package.
     *
     * @throws IllegalArgumentException when one is wrong; the message names it
     */
    public static GraphTargets fromEnvironment(Map<String, String> variables) {
        return new GraphTargets(
                read("ontologyGraph", ONTOLOGY_VARIABLE, variables), read("shapeGraph", SHAPE_VARIABLE, variables));
    }

    private static String read(String setting, String variable, Map<String, String> variables) {
        String value = variables.get(variable);
        return value == null || value.isEmpty() ? PACKAGE : check(setting, value, " (from env " + variable + ")");
    }

    /** The setting of this process. */
    public static GraphTargets current() {
        return current;
    }

    /** Changes the setting of this process. */
    public static void set(GraphTargets targets) {
        current = Objects.requireNonNull(targets, "The targets must not be null.");
    }

    /** Whether all packages are kept in the graph with this name. */
    static boolean isShared(String target) {
        return !target.equals(PACKAGE) && !target.equals(DEFAULT);
    }

    private static String check(String setting, String value, String from) {
        Objects.requireNonNull(value, setting);
        if (!isShared(value)) {
            return value;
        }
        String problem = null;
        if (!IRI.matcher(value).matches()) {
            throw new IllegalArgumentException("Invalid " + setting + " " + Json.write(value) + from
                    + ": expected 'package' (one graph per package, the default), 'default' (the default graph) or the "
                    + "absolute IRI of one shared graph.");
        } else if (Graphs.isReadOnly(value) || value.startsWith("urn:x-arq:")) {
            problem =
                    "that name stands for graphs the store resolves itself and cannot be written; name a graph of its "
                            + "own.";
        } else if (OF_A_PACKAGE.matcher(value).find()) {
            problem =
                    "that is the name of a package's own graph in the 'package' mode; name a shared graph of its own.";
        }
        if (problem != null) {
            throw new IllegalArgumentException("Invalid " + setting + " <" + value + ">" + from + ": " + problem);
        }
        return value;
    }
}
