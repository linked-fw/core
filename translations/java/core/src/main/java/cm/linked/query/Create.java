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
                false,
                null,
                null));
    }

    private Create(MutationModel mutation) {
        this.mutation = mutation;
    }

    /** What is written, after it was checked: for code that stores or prints it in another form. */
    @SuppressWarnings("exports")
    public MutationModel.Data.Description data() {
        return mutation.data();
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
