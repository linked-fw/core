package cm.linked.storage;

/** Something a query can need that not every dataset knows. A dataset names those it does in {@link Dataset#supports}. */
public enum QueryFeature {
    /** Grouped selects. */
    GROUP_BY("groupBy"),
    /** The smallest value of a group. */
    MIN("min"),
    /** The greatest value of a group. */
    MAX("max"),
    /** Deletes of nodes whatever their shape. */
    SHAPELESS_DELETE("shapelessDelete"),
    /** Reads of triples by predicate or object. */
    TRIPLES_PATTERN("triplesPattern"),
    /** Questions with a yes or a no. A dataset without it is sent a select of one node. */
    ASK("ask"),
    /** Reads of triples. */
    TRIPLES("triples"),
    /** Reads of which terms occur in triples. */
    TRIPLES_TERMS("triplesTerms"),
    /** Queries inside a transaction. */
    TRANSACTIONS("transactions");

    private final String key;

    QueryFeature(String key) {
        this.key = key;
    }

    /** The name in the {@code requires} of a query. */
    public String key() {
        return key;
    }
}
