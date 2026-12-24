package cm.linked.query;

import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.NodeId;
import cm.linked.wire.SelectModel.Target;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.function.Function;

/**
 * Reads nodes of a shape. Every method gives a new query and leaves this one as it is.
 *
 * <pre>{@code
 * Person_.select(p -> fields(p.name, p.friends().name))
 *         .where(p -> p.hobby.eq("Chess"))
 *         .orderBy(p -> p.name)
 *         .limit(10);
 * }</pre>
 *
 * <p>{@code exec()} gives a list. {@link #forId} and {@link #one()} make a {@link SelectOne}, for one node.
 *
 * @param <T> what a row is given as: the interface of the shape, unless {@link #as} says something else
 * @param <N> the generated model of one node
 */
@CheckReturnValue
public final class Select<T, N extends NodePath<N>> extends SelectQuery<Select<T, N>, T, N, List<T>> {

    Select(SelectModel query, Function<Route, N> model, Class<T> rowType) {
        super(query, model, rowType);
    }

    /** Reads one node. With {@code null} the query is about a node that does not exist, and finds nothing. */
    public SelectOne<T, N> forId(NodeReference id) {
        return one(query).forId(id);
    }

    /** Reads one node; the id is a full IRI or a prefixed name. */
    public SelectOne<T, N> forId(String id) {
        return one(query).forId(id);
    }

    /** Reads these nodes; the ids are full IRIs or prefixed names. */
    public Select<T, N> forIds(String... ids) {
        return forIds(Checks.each("The ids", ids).stream().map(Linked::iri).toList());
    }

    /** Reads these nodes. */
    public Select<T, N> forIds(NodeReference... ids) {
        return forIds(Checks.each("The ids", ids));
    }

    /** Reads these nodes. An empty collection chooses none in particular, so every node is read. */
    public Select<T, N> forIds(Collection<? extends NodeReference> ids) {
        List<String> subjects = new ArrayList<>();
        for (NodeReference id : Checks.<NodeReference>ordered(ids)) {
            NodeId subject = Ids.target(id);
            if (subject.context()) {
                throw new IllegalArgumentException(
                        "A context without a value cannot be one of several nodes to read; use where(p -> p.in(…)).");
            }
            subjects.add(subject.value());
        }
        return with(query.withTarget(new Target(
                null,
                subjects.isEmpty() ? null : List.copyOf(subjects),
                false,
                query.target().nullSubject())));
    }

    /** Reads every node of the shape again, after {@code forId} or {@code forIds}. */
    public Select<T, N> forAll() {
        return forIds(List.of());
    }

    /** Groups the rows by fields of the select, which all need a name. */
    public GroupedSelect<Row> groupBy(String... names) {
        return GroupedSelect.of(query, Checks.each("The names", names));
    }

    /** Asks for one node instead of a list. */
    public SelectOne<T, N> one() {
        return one(query).one();
    }

    /**
     * The rows as another type: a record with a component for each name that is selected, or a {@link Row}.
     *
     * <pre>{@code
     * record Card(String name, int friends) {}
     *
     * Person_.select(p -> fields(p.name, p.friends().size().as("friends"))).as(Card.class);
     * }</pre>
     */
    public <C> Select<C, N> as(Class<C> type) {
        return new Select<>(query, model, Checks.given(type, "The type"));
    }

    @Override
    Select<T, N> with(SelectModel changed) {
        return new Select<>(changed, model, rowType);
    }

    /** Not an empty list, which says that there are none. */
    @Override
    List<T> notReady() {
        return null;
    }

    @Override
    List<T> read(Object answer) {
        Columns columns = Columns.of(query);
        RowType<T> type = columns.as(rowType);
        return Answers.rows(answer, columns).stream().map(type::read).toList();
    }

    private SelectOne<T, N> one(SelectModel query) {
        return new SelectOne<>(query, model, rowType);
    }
}
