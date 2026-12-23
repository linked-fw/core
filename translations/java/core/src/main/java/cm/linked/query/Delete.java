package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;
import cm.linked.wire.SelectModel.NodeId;
import cm.linked.wire.Term;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

/** Deletes nodes, with the nodes that are part of them. */
public final class Delete implements Query {

    private final MutationModel mutation;

    private Delete(MutationModel mutation) {
        this.mutation = mutation;
    }

    static Delete ids(ShapeDefinition shape, NodeReference first, NodeReference... more) {
        List<NodeReference> ids = new ArrayList<>(List.of(Checks.given(first, "The id")));
        ids.addAll(List.of(more));
        return ids(shape, ids);
    }

    static Delete ids(ShapeDefinition shape, Collection<? extends NodeReference> ids) {
        if (ids.isEmpty()) {
            throw new IllegalArgumentException("delete needs at least one id. To delete every node, use deleteAll().");
        }
        return new Delete(
                new MutationModel("delete", shape, "ids", null, null, nodeIds(ids), null, null));
    }

    static Delete all(ShapeDefinition shape) {
        return new Delete(new MutationModel("delete", shape, "all", null, null, null, null, null));
    }

    static Delete where(ShapeDefinition shape, Term condition) {
        return new Delete(new MutationModel("delete", shape, "where", null, null, null, condition, null));
    }

    /** Deletes nodes whatever their shape. */
    public static Delete nodes(NodeReference first, NodeReference... more) {
        List<NodeReference> ids = new ArrayList<>(List.of(Checks.given(first, "The id")));
        ids.addAll(List.of(more));
        return nodes(ids);
    }

    /** Deletes nodes whatever their shape; the ids are full IRIs or prefixed names. */
    public static Delete nodes(String first, String... more) {
        return nodes(Ids.reference(first), Ids.references(more));
    }

    /** Deletes nodes whatever their shape; there must be at least one. */
    public static Delete nodes(Collection<? extends NodeReference> ids) {
        if (ids.isEmpty()) {
            throw new IllegalArgumentException("delete needs at least one id.");
        }
        return new Delete(
                new MutationModel("delete", null, "shapeless", null, null, nodeIds(ids), null, null));
    }

    private static List<NodeId> nodeIds(Collection<? extends NodeReference> ids) {
        return ids.stream().map(Ids::id).toList();
    }

    /** The same query inside a transaction. */
    public Delete inTransaction(String id) {
        return new Delete(mutation.withTransactionId(Checks.transaction(mutation.transactionId(), id)));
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
