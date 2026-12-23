package cm.linked.query;

/** Replaces, patches or drops a graph, or creates one with content. */
public final class GraphQuery implements Query {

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
    public String toJson() {
        return query.toJson();
    }

    @Override
    public String toString() {
        return toJson();
    }
}
