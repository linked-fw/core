package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.ShapeSource;
import cm.linked.wire.DebugText;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel;
import java.util.Collection;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * A shape as a value: {@code Person_.SHAPE}. It is what casts and {@code minus} take, and it starts the same queries as
 * the static methods of {@code Person_}, for code that works with any shape.
 *
 * @param <T> what a node is given as in an answer: the interface of the shape
 * @param <N> the generated model of one node
 * @param <S> the generated model of a set of nodes
 * @param <D> the generated description of a node to write
 */
@CheckReturnValue
public final class ShapeType<T, N extends NodePath<N>, S extends NodeSetPath<N, S>, D extends NodeData<D>>
        implements ShapeSource {

    private static final String NAMED_GRAPH = "https://linked.cm/shape/core/NamedGraph";

    private final ShapeDefinition definition;
    private final Class<T> rowType;
    private final Function<Route, N> node;
    private final Function<Route, S> nodes;
    private final Function<NodeData.State, D> data;
    private volatile boolean found;

    /** For generated models. */
    public ShapeType(
            ShapeDefinition definition,
            Class<T> rowType,
            Function<Route, N> node,
            Function<Route, S> nodes,
            Function<NodeData.State, D> data) {
        this.definition = definition;
        this.rowType = rowType;
        this.node = node;
        this.nodes = nodes;
        this.data = data;
    }

    @Override
    public ShapeDefinition definition() {
        return definition;
    }

    /**
     * The definition, for a query. The registry must have found the shape: some conditions are written by what it knows,
     * and a sync would leave the shape out.
     */
    ShapeDefinition queried() {
        if (!found) {
            ShapeRegistry.global().checkFound(definition);
            found = true;
        }
        return definition;
    }

    /** Starts a query with nothing selected: for its count, or to select later. */
    public Select<T, N> select() {
        return new Select<>(SelectModel.of(queried()), node, rowType);
    }

    /** Selects one property, or several with {@link Linked#fields}. */
    public Select<T, N> select(Function<? super N, ? extends Selection> selection) {
        return select().select(selection);
    }

    /** Selects the fields of a set. */
    public Select<T, N> select(FieldSet fields) {
        return select().select(fields);
    }

    /**
     * Selects properties by label, and what relations lead to with dots: {@code select("name", "friends.name")}. For
     * shapes that are only known at run time; a generated model has the properties themselves.
     */
    public Select<T, N> select(String path, String... more) {
        return select(FieldSet.of(queried(), path).add(more));
    }

    /** Selects every property. */
    public Select<T, N> selectAll() {
        return select().selectAll();
    }

    /** Asks how many nodes there are. */
    public Count count() {
        return select().count();
    }

    /** Asks whether a node of this shape exists. */
    public Ask exists(NodeReference id) {
        return select().forId(id).exists();
    }

    /** Asks whether a node of this shape exists; the id is a full IRI or a prefixed name. */
    public Ask exists(String id) {
        return select().forId(id).exists();
    }

    /**
     * Every node of this shape, as a set that no relation leads to, inside a callback of a query: {@code Person_.select(p
     * -> Article_.match().size())}.
     */
    public S match() {
        return nodes(Route.match(queried()));
    }

    /**
     * The nodes of this shape that meet a condition, inside a callback of a query, whose nodes the condition can use:
     * {@code Person_.select(p -> Article_.match(a -> a.author().eq(p)).select(a -> a.title))}.
     */
    public S match(Function<? super N, ? extends Condition> condition) {
        return match().where(condition);
    }

    /** An empty description of a node. */
    public D data() {
        return data.apply(NodeData.State.of(queried()));
    }

    /** Creates a node: {@code create(p -> p.name("Moa").bestFriend(moa))}. */
    public Mutation<T> create(Function<? super D, ? extends D> describe) {
        return Mutation.attempt("create", definition, () -> create(Checks.<D, D>call(describe, data(), "The data")));
    }

    /** Creates a node. */
    public Mutation<T> create(D node) {
        return Mutation.attempt("create", definition, () -> Mutation.create(checkMutable(), node, rowType));
    }

    /** Changes nodes; name them next with {@code forId}, {@code where} or {@code forAll}. */
    public UpdateTarget<T, N> update(Function<? super D, ? extends D> describe) {
        return updateWith(PropertyPath.start(), () -> Checks.<D, D>call(describe, data(), "The data"));
    }

    /** Changes nodes, computing from what they have now: {@code update((m, old) -> m.count(old.count.plus(1)))}. */
    public UpdateTarget<T, N> update(BiFunction<? super D, ? super N, ? extends D> describe) {
        Route start = Route.start(definition);
        return updateWith(start.path, () -> Checks.given(describe, "The data").apply(data(), node(start)));
    }

    /** Changes nodes. */
    public UpdateTarget<T, N> update(D changes) {
        return updateWith(PropertyPath.start(), () -> changes);
    }

    private UpdateTarget<T, N> updateWith(PropertyPath node, Supplier<? extends D> changes) {
        return new UpdateTarget<>(definition, rowType, this.node, node, () -> {
            checkMutable();
            return changes.get();
        });
    }

    /** Changes a node, or creates it when it does not exist; name it next with {@code forId}. */
    public UpsertTarget<T> upsert(Function<? super D, ? extends D> describe) {
        return upsertWith(PropertyPath.start(), () -> Checks.<D, D>call(describe, data(), "The data"));
    }

    /** Changes a node, or creates it when it does not exist, computing from what it has now. */
    public UpsertTarget<T> upsert(BiFunction<? super D, ? super N, ? extends D> describe) {
        Route start = Route.start(definition);
        return upsertWith(start.path, () -> Checks.given(describe, "The data").apply(data(), node(start)));
    }

    /** Changes a node, or creates it when it does not exist. */
    public UpsertTarget<T> upsert(D changes) {
        return upsertWith(PropertyPath.start(), () -> changes);
    }

    private UpsertTarget<T> upsertWith(PropertyPath node, Supplier<? extends D> changes) {
        return new UpsertTarget<>(definition, rowType, node, () -> {
            checkMutable();
            return changes.get();
        });
    }

    /** Deletes nodes. */
    public Mutation<DeleteResult> delete(NodeReference first, NodeReference... more) {
        return Mutation.attempt("delete", definition, () -> Mutation.delete(checkMutable(), first, more));
    }

    /** Deletes nodes; the ids are full IRIs or prefixed names. */
    public Mutation<DeleteResult> delete(String first, String... more) {
        return Mutation.attempt(
                "delete",
                definition,
                () -> Mutation.delete(checkMutable(), Ids.reference(first), Ids.references(more)));
    }

    /** Deletes the nodes in a collection, which must not be empty. */
    public Mutation<DeleteResult> delete(Collection<? extends NodeReference> ids) {
        return Mutation.attempt("delete", definition, () -> Mutation.delete(checkMutable(), ids));
    }

    /** Deletes every node of this shape. */
    public ConditionalMutation<N, DeleteResult> deleteAll() {
        return ConditionalMutation.ofAll(
                "delete",
                "all",
                checkMutable(),
                PropertyPath.start(),
                null,
                this::node,
                answer -> DeleteResult.read(answer, null),
                null);
    }

    /** Deletes the nodes that meet a condition. */
    public ConditionalMutation<N, DeleteResult> deleteWhere(Function<? super N, ? extends Condition> condition) {
        return deleteAll().where(condition);
    }

    /** Refuses the records of graphs, which change with the graph they are about. */
    private ShapeDefinition checkMutable() {
        for (ShapeDefinition shape = definition; shape != null; shape = shape.parent()) {
            if (shape.id().equals(NAMED_GRAPH)) {
                throw new UnsupportedOperationException("The record of a graph changes with the graph: use create, "
                        + "update and delete of " + definition.name() + "_.");
            }
        }
        return queried();
    }

    N node(Route place) {
        queried();
        return node.apply(place);
    }

    S nodes(Route place) {
        queried();
        return nodes.apply(place);
    }

    @Override
    public String toString() {
        return DebugText.of(this, definition.name());
    }
}
