package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel;
import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.SelectModel.NodeId;
import cm.linked.wire.Term;
import java.util.function.Function;

/**
 * Changes that still need to know which nodes they are for.
 *
 * @param <N> the generated model of one node
 */
public final class UpdateTarget<N extends NodePath<N>> {

    private final ShapeDefinition shape;
    private final Function<Route, N> model;
    private final Data.Description changes;

    UpdateTarget(ShapeDefinition shape, Function<Route, N> model, NodeData<?> changes) {
        this.shape = shape;
        this.model = model;
        this.changes = DataTerms.partial(Checks.given(changes, "The data"));
    }

    /** Changes one node. */
    public Update forId(NodeReference id) {
        return update("for", Ids.target(Checks.given(id, "The id")), null);
    }

    /** Changes one node; the id is a full IRI or a prefixed name. */
    public Update forId(String id) {
        return forId(Ids.reference(id));
    }

    /** Changes every node that meets a condition. */
    public Update where(Function<? super N, ? extends Condition> condition) {
        return update("where", null, Terms.of(condition.apply(model.apply(Route.start(shape)))));
    }

    /** Changes every node of the shape. */
    public Update forAll() {
        return update("forAll", null, null);
    }

    private Update update(String mode, NodeId id, Term where) {
        return new Update(new MutationModel("update", shape, mode, changes, id, null, where, null));
    }
}
