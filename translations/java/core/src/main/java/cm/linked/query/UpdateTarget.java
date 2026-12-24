package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel;
import cm.linked.wire.MutationModel.Data;
import java.util.function.Function;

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
    private final Data.Description changes;

    UpdateTarget(ShapeDefinition shape, Class<T> rowType, Function<Route, N> model, NodeData<?> changes) {
        this.shape = shape;
        this.rowType = rowType;
        this.model = model;
        this.changes = DataTerms.partial(Checks.given(changes, "The data"));
    }

    /** Changes one node. */
    public Mutation<T> forId(NodeReference id) {
        return new Mutation<>(
                new MutationModel(
                        "update",
                        shape,
                        "for",
                        changes,
                        Ids.target(Checks.given(id, "The id")),
                        null,
                        false,
                        null,
                        null),
                Mutation.written(rowType));
    }

    /** Changes one node; the id is a full IRI or a prefixed name. */
    public Mutation<T> forId(String id) {
        return forId(Ids.reference(id));
    }

    /** Changes every node that meets a condition. */
    public ConditionalMutation<N, Void> where(Function<? super N, ? extends Condition> condition) {
        return forAll().where(condition);
    }

    /** Changes every node of the shape. */
    public ConditionalMutation<N, Void> forAll() {
        return ConditionalMutation.ofAll("update", "forAll", shape, changes, model, answer -> null);
    }
}
