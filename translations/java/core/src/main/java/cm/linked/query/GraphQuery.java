package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;

/** Replaces, patches or drops a graph, or creates one with content. */
public final class GraphQuery extends Query<GraphResult> {

    private final GraphModel query;

    GraphQuery(GraphModel query) {
        this.query = query;
    }

    /** The hash to record for the content, in place of the one that whoever runs the query computes. */
    public GraphQuery withContentHash(String hash) {
        if (query.content() == null && query.patch() == null) {
            throw new IllegalStateException("There is no content here to give a hash.");
        }
        return new GraphQuery(query.withContentHash(Checks.given(hash, "The hash")));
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
