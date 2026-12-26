package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.Term;
import java.util.Set;
import java.util.function.Function;

/**
 * An update or a delete of every node of a shape, or of those that meet a condition. What is wrong with it is thrown when
 * it is executed or written as JSON, as for a {@link Mutation}.
 *
 * @param <N> the generated model of one node
 * @param <R> what the answer is read as; nothing says which nodes were changed
 */
public final class ConditionalMutation<N extends NodePath<N>, R> extends Query<R> {

    private final Function<Route, N> model;
    private final MutationModel mutation;
    private final Function<Object, R> reader;

    /** What is wrong with it, or {@code null}. */
    private final RuntimeException refusal;

    private ConditionalMutation(
            Function<Route, N> model, MutationModel mutation, Function<Object, R> reader, RuntimeException refusal) {
        this.model = model;
        this.mutation = mutation;
        this.reader = reader;
        this.refusal = refusal;
    }

    /** A change of every node, until {@link #where} says of which. */
    static <N extends NodePath<N>, R> ConditionalMutation<N, R> ofAll(
            String operation,
            String mode,
            ShapeDefinition shape,
            PropertyPath node,
            MutationModel.Data.Description changes,
            Function<Route, N> model,
            Function<Object, R> reader,
            RuntimeException refusal) {
        return new ConditionalMutation<>(
                model,
                new MutationModel(operation, shape, node, mode, changes, null, null, false, null, null),
                reader,
                refusal);
    }

    /** Only for the nodes that meet a condition. A second one is added: both must hold. */
    public ConditionalMutation<N, R> where(Function<? super N, ? extends Condition> condition) {
        if (refusal != null) {
            return this;
        }
        try {
            Term added = Terms.condition(condition, model.apply(Route.start(mutation.node(), mutation.shape())));
            return new ConditionalMutation<>(
                    model, mutation.withWhere(Terms.both(mutation.where(), added)), reader, null);
        } catch (RuntimeException e) {
            return new ConditionalMutation<>(model, mutation, reader, e);
        }
    }

    @Override
    void checkReadable() {
        if (refusal != null) {
            throw refusal;
        }
    }

    @Override
    public ShapeDefinition shape() {
        return mutation.shape();
    }

    @Override
    public Set<QueryFeature> requires() {
        return Features.of(mutation, super.requires());
    }

    @Override
    public String transactionId() {
        return mutation.transactionId();
    }

    @Override
    public String toJson() {
        checkReadable();
        return Encoder.encode(mutation);
    }

    @Override
    ConditionalMutation<N, R> withTransactionId(String id) {
        return new ConditionalMutation<>(model, mutation.withTransactionId(id), reader, refusal);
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
