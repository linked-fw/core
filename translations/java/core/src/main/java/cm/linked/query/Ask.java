package cm.linked.query;

import cm.linked.wire.Encoder;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Target;

/** Asks whether a select reads any node. */
public final class Ask implements Query {

    private final SelectModel query;

    Ask(SelectModel query) {
        this.query = query;
    }

    /** Asks whether a node exists, whatever its shape. */
    public static Ask node(NodeReference id) {
        NodeReference node = Checks.given(id, "The id");
        return new Ask(SelectModel.of(null).withTarget(new Target(Ids.target(node), null, true, false)));
    }

    /** Asks in these graphs, by name. */
    public Ask from(String... graphs) {
        return new Ask(query.withGraphs(Checks.graphs(graphs)));
    }

    /** The same query inside a transaction. */
    public TransactionQuery inTransaction(String id) {
        return new TransactionQuery(id, transaction -> Encoder.encodeAsk(query.withTransactionId(transaction)));
    }

    @Override
    public String toJson() {
        return Encoder.encodeAsk(query);
    }

    @Override
    public String toString() {
        return toJson();
    }
}
