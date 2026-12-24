package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.CreatedData;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;

/** Creates one node, with the nodes described inside it. */
public final class Create implements Query {

    static {
        CreatedData.readWith(create -> ((Create) create).mutation.data());
    }

    private final MutationModel mutation;

    Create(ShapeDefinition shape, NodeData<?> data) {
        this(new MutationModel(
                "create",
                shape,
                null,
                DataTerms.complete(Checks.given(data, "The data")),
                null,
                null,
                false,
                null,
                null));
    }

    private Create(MutationModel mutation) {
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
