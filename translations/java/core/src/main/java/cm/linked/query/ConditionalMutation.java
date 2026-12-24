package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;
import cm.linked.wire.Term;
import java.util.function.Function;

/**
 * An update or a delete of every node of a shape, or of those that meet a condition.
 *
 * @param <N> the generated model of one node
 * @param <R> what the answer is read as; nothing says which nodes were changed
 */
public final class ConditionalMutation<N extends NodePath<N>, R> extends Query<R> {

    private final Function<Route, N> model;
    private final MutationModel mutation;
    private final Function<Object, R> reader;

    private ConditionalMutation(Function<Route, N> model, MutationModel mutation, Function<Object, R> reader) {
        this.model = model;
        this.mutation = mutation;
        this.reader = reader;
    }

    /** A change of every node, until {@link #where} says of which. */
    static <N extends NodePath<N>, R> ConditionalMutation<N, R> ofAll(
            String operation,
            String mode,
            ShapeDefinition shape,
            MutationModel.Data.Description changes,
            Function<Route, N> model,
            Function<Object, R> reader) {
        return new ConditionalMutation<>(
                model, new MutationModel(operation, shape, mode, changes, null, null, false, null, null), reader);
    }

    /** Only for the nodes that meet a condition. A second one is added: both must hold. */
    public ConditionalMutation<N, R> where(Function<? super N, ? extends Condition> condition) {
        Term added = Terms.condition(condition, model.apply(Route.start(mutation.shape())));
        return new ConditionalMutation<>(model, mutation.withWhere(Terms.both(mutation.where(), added)), reader);
    }

    @Override
    public ShapeDefinition shape() {
        return mutation.shape();
    }

    @Override
    public String transactionId() {
        return mutation.transactionId();
    }

    @Override
    public String toJson() {
        return Encoder.encode(mutation);
    }

    @Override
    ConditionalMutation<N, R> withTransactionId(String id) {
        return new ConditionalMutation<>(model, mutation.withTransactionId(id), reader);
    }

    @Override
    Object send(Dataset dataset) {
        return Mutation.send(this, mutation, dataset);
    }

    @Override
    R read(Object answer) {
        return reader.apply(answer);
    }
}
