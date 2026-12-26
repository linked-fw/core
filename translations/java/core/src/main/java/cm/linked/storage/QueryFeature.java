package cm.linked.storage;

/**
 * Something a query can need that not every dataset knows. A dataset names those it does in {@link Dataset#supports}.
 * Those of a query extension have its name: {@code new QueryFeature("geo")}.
 *
 * @param key the name in the {@code requires} of a query
 */
public record QueryFeature(String key) {
    /** Grouped selects. */
    public static final QueryFeature GROUP_BY = new QueryFeature("groupBy");
    /** The smallest value of a group. */
    public static final QueryFeature MIN = new QueryFeature("min");
    /** The greatest value of a group. */
    public static final QueryFeature MAX = new QueryFeature("max");
    /** Paths of a select that end at the same node. */
    public static final QueryFeature SHARED_NODES = new QueryFeature("sharedNodes");
    /** Deletes of nodes whatever their shape. */
    public static final QueryFeature SHAPELESS_DELETE = new QueryFeature("shapelessDelete");
    /** Reads of triples by predicate or object. */
    public static final QueryFeature TRIPLES_PATTERN = new QueryFeature("triplesPattern");
    /** Questions with a yes or a no. A dataset without it is sent a select of one node. */
    public static final QueryFeature ASK = new QueryFeature("ask");
    /** Reads of triples. */
    public static final QueryFeature TRIPLES = new QueryFeature("triples");
    /** Reads of which terms occur in triples. */
    public static final QueryFeature TRIPLES_TERMS = new QueryFeature("triplesTerms");
    /** Queries inside a transaction. */
    public static final QueryFeature TRANSACTIONS = new QueryFeature("transactions");

    /** Checks that there is a name. */
    public QueryFeature {
        if (key == null || key.isEmpty()) {
            throw new IllegalArgumentException("A feature needs its name.");
        }
    }

    @Override
    public String toString() {
        return key;
    }
}
