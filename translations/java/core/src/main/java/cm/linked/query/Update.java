package cm.linked.query;

import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;

/** Changes nodes, or for an upsert creates the one that does not exist yet. */
public final class Update implements Query {

    private final MutationModel mutation;

    Update(MutationModel mutation) {
        this.mutation = mutation;
    }

    /** The same query inside a transaction. */
    public TransactionQuery inTransaction(String id) {
        return new TransactionQuery(id, transaction -> Encoder.encode(mutation.withTransactionId(transaction)));
    }

    @Override
    public String toJson() {
        return Encoder.encode(mutation);
    }

    @Override
    public String toString() {
        return toJson();
    }
}
