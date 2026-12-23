package cm.linked.graph;

/**
 * Triples to insert in a graph, to delete from it, or both.
 *
 * @param insert the triples to insert, or {@code null}
 * @param delete the triples to delete, or {@code null}
 */
public record GraphPatch(GraphContent insert, GraphContent delete) {

    /** Checks that there is something to do. */
    public GraphPatch {
        if (insert == null && delete == null) {
            throw new IllegalArgumentException("A patch needs triples to insert or to delete.");
        }
    }

    /** Triples to insert. */
    public static GraphPatch insert(GraphContent content) {
        return new GraphPatch(content, null);
    }

    /** Triples to delete. */
    public static GraphPatch delete(GraphContent content) {
        return new GraphPatch(null, content);
    }

    /** The same patch, which also deletes. */
    public GraphPatch andDelete(GraphContent content) {
        return new GraphPatch(insert, content);
    }
}
