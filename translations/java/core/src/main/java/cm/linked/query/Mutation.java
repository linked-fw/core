package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;
import cm.linked.wire.SelectModel.NodeId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.function.BiFunction;

/**
 * A create, update, upsert or delete that is complete.
 *
 * <p>A create, and an update or upsert of one node, give the node with what was written. That is what was sent, not what
 * is stored: a computed value, and a relation that nodes were added to or removed from, has no value in it.
 *
 * @param <R> what the answer is read as
 */
public final class Mutation<R> extends Query<R> {

    final MutationModel mutation;
    private final BiFunction<MutationModel, Object, R> reader;

    Mutation(MutationModel mutation, BiFunction<MutationModel, Object, R> reader) {
        this.mutation = mutation;
        this.reader = reader;
    }

    static <T> Mutation<T> create(ShapeDefinition shape, NodeData<?> data, Class<T> rowType) {
        MutationModel.Data.Description node = DataTerms.complete(Checks.given(data, "The data"));
        return new Mutation<>(
                new MutationModel("create", shape, null, node, null, null, false, null, null), written(rowType));
    }

    /** Reads the node that was written. */
    static <T> BiFunction<MutationModel, Object, T> written(Class<T> rowType) {
        return (mutation, answer) -> {
            Columns columns = Columns.of(mutation.data(), mutation.shape());
            String asked = mutation.targetId() == null
                    ? mutation.data().id()
                    : mutation.targetId().context() ? null : mutation.targetId().value();
            return Answers.row(answer, columns)
                    .map(row -> asked == null ? row : Answers.about(asked, row))
                    .map(columns.as(rowType)::read)
                    .orElseThrow(() -> new AnswerException(null, "the node that was written is needed, not null."));
        };
    }

    static Mutation<DeleteResult> delete(ShapeDefinition shape, NodeReference first, NodeReference... more) {
        return delete(shape, all(first, more));
    }

    static Mutation<DeleteResult> delete(ShapeDefinition shape, Collection<? extends NodeReference> ids) {
        if (Checks.given(ids, "The ids").isEmpty()) {
            throw new IllegalArgumentException("delete needs at least one id. To delete every node, use deleteAll().");
        }
        return delete(shape, "ids", ids);
    }

    static Mutation<DeleteResult> deleteAll(ShapeDefinition shape) {
        return delete(shape, "all", null);
    }

    /** Deletes nodes whatever their shape. */
    public static Mutation<DeleteResult> deleteNodes(NodeReference first, NodeReference... more) {
        return deleteNodes(all(first, more));
    }

    /** Deletes nodes whatever their shape; the ids are full IRIs or prefixed names. */
    public static Mutation<DeleteResult> deleteNodes(String first, String... more) {
        return deleteNodes(Ids.reference(first), Ids.references(more));
    }

    /** Deletes nodes whatever their shape; there must be at least one. */
    public static Mutation<DeleteResult> deleteNodes(Collection<? extends NodeReference> ids) {
        if (Checks.given(ids, "The ids").isEmpty()) {
            throw new IllegalArgumentException("delete needs at least one id.");
        }
        return delete(null, "shapeless", ids);
    }

    private static Mutation<DeleteResult> delete(
            ShapeDefinition shape, String mode, Collection<? extends NodeReference> ids) {
        List<NodeId> nodes = ids == null
                ? null
                : Checks.<NodeReference>ordered(ids).stream().map(Ids::id).toList();
        return new Mutation<>(
                new MutationModel("delete", shape, mode, null, null, nodes, false, null, null),
                (mutation, answer) -> DeleteResult.read(answer, mutation.ids()));
    }

    private static List<NodeReference> all(NodeReference first, NodeReference... more) {
        List<NodeReference> ids = new ArrayList<>(List.of(Checks.given(first, "The id")));
        ids.addAll(Checks.each("The ids", more));
        return ids;
    }

    @Override
    public ShapeDefinition shape() {
        return mutation.shape();
    }

    @Override
    public Set<QueryFeature> requires() {
        return shape() == null ? Features.with(QueryFeature.SHAPELESS_DELETE, super.requires()) : super.requires();
    }

    @Override
    public String transactionId() {
        return mutation.transactionId();
    }

    @Override
    public String toJson() {
        return Encoder.encode(mutation);
    }

    /** Sends it to the dataset for its shape. A delete without a shape is only sent when there is one dataset. */
    @Override
    public R exec() {
        checkOneDataset();
        return super.exec();
    }

    @Override
    CompletableFuture<R> startAnywhere() {
        checkOneDataset();
        return super.startAnywhere();
    }

    private void checkOneDataset() {
        int known = shape() == null ? LinkedStorage.getDatasets().size() : 1;
        if (known > 1) {
            throw new IllegalStateException("A delete without a shape deletes in one dataset, and LinkedStorage knows "
                    + known + ", so it was sent to none. Name the dataset: exec(dataset).");
        }
    }

    @Override
    Mutation<R> withTransactionId(String id) {
        return new Mutation<>(mutation.withTransactionId(id), reader);
    }

    @Override
    Object send(Dataset dataset) {
        return send(this, mutation, dataset);
    }

    static Object send(Query<?> query, MutationModel mutation, Dataset dataset) {
        return switch (mutation.operation()) {
            case "create" -> dataset.createQuery(query);
            case "delete" -> dataset.deleteQuery(query);
            default -> dataset.updateQuery(query);
        };
    }

    @Override
    R read(Object answer) {
        return reader.apply(mutation, answer);
    }

    Mutation<R> keepingIncoming() {
        return new Mutation<>(
                new MutationModel(
                        mutation.operation(),
                        mutation.shape(),
                        mutation.mode(),
                        null,
                        null,
                        mutation.ids(),
                        true,
                        null,
                        mutation.transactionId()),
                reader);
    }
}
