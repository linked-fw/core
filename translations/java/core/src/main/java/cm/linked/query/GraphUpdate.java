package cm.linked.query;

import cm.linked.graph.GraphContent;
import cm.linked.graph.GraphPatch;

/** Changes the record of a graph, and its content when asked to. */
public final class GraphUpdate implements Query {

    private final GraphModel query;

    GraphUpdate(GraphModel query) {
        this.query = query;
    }

    /** Also replaces everything in the graph. */
    public GraphQuery replaceContent(GraphContent content) {
        return new GraphQuery(query.withContent(GraphType.REPLACE, content));
    }

    /** Also inserts and deletes triples. */
    public GraphQuery patchContent(GraphPatch patch) {
        return new GraphQuery(query.withPatch(patch));
    }

    @Override
    public String toJson() {
        return query.toJson();
    }

    @Override
    public String toString() {
        return toJson();
    }
}
