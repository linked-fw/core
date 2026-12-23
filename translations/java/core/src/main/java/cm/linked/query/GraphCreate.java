package cm.linked.query;

import cm.linked.graph.GraphContent;

/** Creates a graph, empty unless it is given content. */
public final class GraphCreate implements Query {

    private final GraphModel query;

    GraphCreate(GraphModel query) {
        this.query = query;
    }

    /** Creates the graph with these triples in it. */
    public GraphQuery withContent(GraphContent content) {
        return new GraphQuery(query.withContent(query.kind(), content));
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
