package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;
import java.util.function.Function;

/**
 * An update or a delete of every node that meets a condition.
 *
 * @param <N> the generated model of one node
 */
public final class ConditionalMutation<N extends NodePath<N>> implements Query {

    private final Function<Route, N> model;
    private final MutationModel mutation;

    private ConditionalMutation(Function<Route, N> model, MutationModel mutation) {
        this.model = model;
        this.mutation = mutation;
    }

    static <N extends NodePath<N>> ConditionalMutation<N> of(
            String operation,
            ShapeDefinition shape,
            MutationModel.Data.Description changes,
            Function<Route, N> model,
            Function<? super N, ? extends Condition> condition) {
        return new ConditionalMutation<>(
                        model, new MutationModel(operation, shape, "where", changes, null, null, null, null))
                .where(condition);
    }

    /** Only for the nodes that meet another condition too. */
    public ConditionalMutation<N> where(Function<? super N, ? extends Condition> condition) {
        N subject = model.apply(Route.start(mutation.shape()));
        return new ConditionalMutation<>(
                model, mutation.withWhere(Terms.both(mutation.where(), Terms.of(condition.apply(subject)))));
    }

    /** The same query inside a transaction. */
    public ConditionalMutation<N> inTransaction(String id) {
        return new ConditionalMutation<>(
                model, mutation.withTransactionId(Checks.transaction(mutation.transactionId(), id)));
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
