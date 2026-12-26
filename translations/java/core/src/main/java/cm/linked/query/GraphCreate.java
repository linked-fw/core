package cm.linked.query;

import cm.linked.graph.GraphContent;
import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;

/** Creates a graph, empty unless it is given content. */
public final class GraphCreate extends Query<GraphResult> {

    private final GraphModel query;

    GraphCreate(GraphModel query) {
        this.query = query;
    }

    /** Creates the graph with these triples in it. */
    public GraphQuery withContent(GraphContent content) {
        return new GraphQuery(query.withContent(query.kind(), content));
    }

    @Override
    public ShapeDefinition shape() {
        return query.record();
    }

    @Override
    public String toJson() {
        return query.toJson();
    }

    @Override
    public boolean runsInTransaction() {
        return false;
    }

    @Override
    Object send(Dataset dataset) {
        return dataset.graphQuery(this);
    }

    @Override
    GraphResult read(Object answer) {
        return GraphResult.read(answer);
    }
}
