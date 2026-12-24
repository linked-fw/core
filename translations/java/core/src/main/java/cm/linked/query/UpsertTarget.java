package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel;
import cm.linked.wire.MutationModel.Data;

/**
 * An upsert that still needs to know which node it is for. It is always for one, as only a known node can be created.
 *
 * @param <T> what the node is given as
 */
@CheckReturnValue
public final class UpsertTarget<T> {

    private final ShapeDefinition shape;
    private final Class<T> rowType;
    private final Data.Description changes;

    UpsertTarget(ShapeDefinition shape, Class<T> rowType, NodeData<?> changes) {
        this.shape = shape;
        this.rowType = rowType;
        this.changes = DataTerms.partial(Checks.given(changes, "The data"));
    }

    /** Changes this node, or creates it. */
    public Mutation<T> forId(NodeReference id) {
        return new Mutation<>(
                new MutationModel(
                        "upsert",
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

    /** Changes this node, or creates it; the id is a full IRI or a prefixed name. */
    public Mutation<T> forId(String id) {
        return forId(Ids.reference(id));
    }
}
