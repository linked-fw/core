package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.ShapeSource;
import cm.linked.wire.DebugText;
import java.util.Collection;
import java.util.function.BiFunction;
import java.util.function.Function;

/**
 * A shape as a value: {@code Person_.SHAPE}. It is what casts and {@code minus} take, and it starts the same queries as
 * the static methods of {@code Person_}, for code that works with any shape.
 *
 * @param <N> the generated model of one node
 * @param <S> the generated model of a set of nodes
 * @param <D> the generated description of a node to write
 */
public final class ShapeType<N extends NodePath<N>, S extends NodeSetPath<N, S>, D extends NodeData<D>>
        implements ShapeSource {

    private static final String NAMED_GRAPH = "https://linked.cm/shape/core/NamedGraph";

    private final ShapeDefinition definition;
    private final Function<Route, N> node;
    private final Function<Route, S> nodes;
    private final Function<NodeData.State, D> data;
    private volatile boolean found;

    /** For generated models. */
    public ShapeType(
            ShapeDefinition definition,
            Function<Route, N> node,
            Function<Route, S> nodes,
            Function<NodeData.State, D> data) {
        this.definition = definition;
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
    public Select<N> select() {
        return new Select<>(queried(), node);
    }

    /** Selects one property, or several with {@link Linked#fields}. */
    public Select<N> select(Function<? super N, ? extends Selection> selection) {
        return select().select(selection);
    }

    /** Selects several properties: {@code select(p -> p.name, p -> p.hobby)}. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    public final Select<N> select(
            Function<? super N, ? extends Selection> first,
            Function<? super N, ? extends Selection> second,
            Function<? super N, ? extends Selection>... more) {
        return select().select(first, second, more);
    }

    /** Selects properties by label: {@code select("name", "friends.name")}. */
    public Select<N> select(String... paths) {
        return select().select(paths);
    }

    /** Selects the fields of a set. */
    public Select<N> select(FieldSet fields) {
        return select().select(fields);
    }

    /** Selects every property. */
    public Select<N> selectAll() {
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

    /** An empty description of a node. */
    public D data() {
        return data.apply(NodeData.State.of(queried()));
    }

    /** Creates a node: {@code create(p -> p.name("Moa").bestFriend(moa))}. */
    public Create create(Function<? super D, ? extends D> describe) {
        return create(Checks.<D, D>call(describe, data(), "The data"));
    }

    /** Creates a node. */
    public Create create(D node) {
        return new Create(checkMutable(), node);
    }

    /** Changes nodes; name them next with {@code forId}, {@code where} or {@code forAll}. */
    public UpdateTarget<N> update(Function<? super D, ? extends D> describe) {
        return update(Checks.<D, D>call(describe, data(), "The data"));
    }

    /** Changes nodes, computing from what they have now: {@code update((m, old) -> m.count(old.count.plus(1)))}. */
    public UpdateTarget<N> update(BiFunction<? super D, ? super N, ? extends D> describe) {
        return update(Checks.given(describe, "The data").apply(data(), node(Route.start(definition))));
    }

    /** Changes nodes. */
    public UpdateTarget<N> update(D changes) {
        return new UpdateTarget<>(checkMutable(), node, changes);
    }

    /** Changes a node, or creates it when it does not exist; name it next with {@code forId}. */
    public UpsertTarget upsert(Function<? super D, ? extends D> describe) {
        return upsert(Checks.<D, D>call(describe, data(), "The data"));
    }

    /** Changes a node, or creates it when it does not exist, computing from what it has now. */
    public UpsertTarget upsert(BiFunction<? super D, ? super N, ? extends D> describe) {
        return upsert(Checks.given(describe, "The data").apply(data(), node(Route.start(definition))));
    }

    /** Changes a node, or creates it when it does not exist. */
    public UpsertTarget upsert(D changes) {
        return new UpsertTarget(checkMutable(), changes);
    }

    /** Deletes nodes. */
    public Delete delete(NodeReference first, NodeReference... more) {
        return Delete.ids(checkMutable(), first, more);
    }

    /** Deletes nodes; the ids are full IRIs or prefixed names. */
    public Delete delete(String first, String... more) {
        return Delete.ids(checkMutable(), Ids.reference(first), Ids.references(more));
    }

    /** Deletes the nodes in a collection, which must not be empty. */
    public Delete delete(Collection<? extends NodeReference> ids) {
        return Delete.ids(checkMutable(), ids);
    }

    /** Deletes every node of this shape. */
    public Delete deleteAll() {
        return Delete.all(checkMutable());
    }

    /** Deletes the nodes that meet a condition. */
    public ConditionalMutation<N> deleteWhere(Function<? super N, ? extends Condition> condition) {
        return ConditionalMutation.of("delete", checkMutable(), null, this::node, condition);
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
