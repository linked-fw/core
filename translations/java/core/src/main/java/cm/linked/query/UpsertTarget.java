package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel;
import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.PropertyPath;
import java.util.function.Supplier;

/**
 * An upsert that still needs to know which node it is for. It is always for one, as only a known node can be created.
 *
 * @param <T> what the node is given as
 */
@CheckReturnValue
public final class UpsertTarget<T> {

    private final ShapeDefinition shape;
    private final Class<T> rowType;
    private final PropertyPath node;
    private final Data.Description changes;

    /** What is wrong with the changes, or {@code null}. */
    private final RuntimeException refusal;

    UpsertTarget(ShapeDefinition shape, Class<T> rowType, PropertyPath node, Supplier<? extends NodeData<?>> changes) {
        this.shape = shape;
        this.node = node;
        this.rowType = rowType;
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

    /** Changes this node, or creates it. */
    public Mutation<T> forId(NodeReference id) {
        return Mutation.attempt("upsert", shape, () -> {
            if (refusal != null) {
                throw refusal;
            }
            return new Mutation<>(
                    new MutationModel(
                            "upsert",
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

    /** Changes this node, or creates it; the id is a full IRI or a prefixed name. */
    public Mutation<T> forId(String id) {
        return Mutation.attempt("upsert", shape, () -> forId(Ids.reference(id)));
    }
}
