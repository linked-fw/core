package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel;
import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.PropertyPath;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * Changes that still need to know which nodes they are for.
 *
 * @param <T> what the node is given as
 * @param <N> the generated model of one node
 */
@CheckReturnValue
public final class UpdateTarget<T, N extends NodePath<N>> {

    private final ShapeDefinition shape;
    private final Class<T> rowType;
    private final Function<Route, N> model;
    private final PropertyPath node;
    private final Data.Description changes;

    /** What is wrong with the changes, or {@code null}. */
    private final RuntimeException refusal;

    UpdateTarget(
            ShapeDefinition shape,
            Class<T> rowType,
            Function<Route, N> model,
            PropertyPath node,
            Supplier<? extends NodeData<?>> changes) {
        this.shape = shape;
        this.node = node;
        this.rowType = rowType;
        this.model = model;
        Data.Description read = null;
        RuntimeException wrong = null;
        try {
            read = DataTerms.partial(Checks.given(changes.get(), "The data"));
        } catch (RuntimeException e) {
            wrong = e;
        }
        this.changes = read;
        this.refusal = wrong;
    }

    /** Changes one node. */
    public Mutation<T> forId(NodeReference id) {
        return Mutation.attempt("update", shape, () -> {
            if (refusal != null) {
                throw refusal;
            }
            return new Mutation<>(
                    new MutationModel(
                            "update",
                            shape,
                            node,
                            "for",
                            changes,
                            Ids.target(Checks.given(id, "The id")),
                            null,
                            false,
                            null,
                            null),
                    Mutation.written(rowType));
        });
    }

    /** Changes one node; the id is a full IRI or a prefixed name. */
    public Mutation<T> forId(String id) {
        return Mutation.attempt("update", shape, () -> forId(Ids.reference(id)));
    }

    /** Changes every node that meets a condition. */
    public ConditionalMutation<N, Void> where(Function<? super N, ? extends Condition> condition) {
        return forAll().where(condition);
    }

    /** Changes every node of the shape. */
    public ConditionalMutation<N, Void> forAll() {
        return ConditionalMutation.ofAll("update", "forAll", shape, node, changes, model, answer -> null, refusal);
    }
}
