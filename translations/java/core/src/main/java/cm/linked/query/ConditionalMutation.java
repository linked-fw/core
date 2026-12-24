package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;
import cm.linked.wire.Term;
import java.util.function.Function;

/**
 * An update or a delete of every node that meets a condition.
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

    static <N extends NodePath<N>, R> ConditionalMutation<N, R> of(
            String operation,
            ShapeDefinition shape,
            MutationModel.Data.Description changes,
            Function<Route, N> model,
            Function<? super N, ? extends Condition> condition,
            Function<Object, R> reader) {
        return new ConditionalMutation<>(
                        model,
                        new MutationModel(operation, shape, "where", changes, null, null, false, null, null),
                        reader)
                .where(condition);
    }

    /** Only for the nodes that meet another condition too. */
    public ConditionalMutation<N, R> where(Function<? super N, ? extends Condition> condition) {
        Route start = Route.start(mutation.shape());
        Term added = Scopes.forChange(Terms.condition(condition, model.apply(start)), start.path);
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
