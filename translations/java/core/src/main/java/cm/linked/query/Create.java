package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;

/** Creates one node, with the nodes described inside it. */
public final class Create implements Query {

    private final MutationModel mutation;

    Create(ShapeDefinition shape, NodeData<?> data) {
        this(new MutationModel(
                "create",
                shape,
                null,
                DataTerms.complete(Checks.given(data, "The data")),
                null,
                null,
                null,
                null));
    }

    private Create(MutationModel mutation) {
        this.mutation = mutation;
    }

    /** The same query inside a transaction. */
    public Create inTransaction(String id) {
        return new Create(mutation.withTransactionId(Checks.transaction(mutation.transactionId(), id)));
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
