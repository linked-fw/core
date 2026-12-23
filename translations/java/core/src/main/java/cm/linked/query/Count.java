package cm.linked.query;

import cm.linked.wire.Encoder;
import cm.linked.wire.SelectModel;

/** Asks how many nodes a select reads. */
public final class Count implements Query {

    private final SelectModel query;

    Count(SelectModel query) {
        this.query = query;
    }

    /** Counts in these graphs, by name. */
    public Count from(String... graphs) {
        return new Count(query.withGraphs(Checks.graphs(graphs)));
    }

    /** The same query inside a transaction. */
    public TransactionQuery inTransaction(String id) {
        return new TransactionQuery(id, transaction -> Encoder.encodeCount(query.withTransactionId(transaction)));
    }

    @Override
    public String toJson() {
        return Encoder.encodeCount(query);
    }

    @Override
    public String toString() {
        return toJson();
    }
}
