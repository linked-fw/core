package cm.linked.query;

import cm.linked.graph.GraphContent;
import cm.linked.graph.GraphPatch;
import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;

/** Changes the record of a graph, and its content when asked to. */
public final class GraphUpdate extends Query<GraphResult> {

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
