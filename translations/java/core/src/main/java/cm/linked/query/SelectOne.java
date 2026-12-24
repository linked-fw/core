package cm.linked.query;

import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.NodeId;
import cm.linked.wire.SelectModel.Target;
import java.util.Collection;
import java.util.Optional;
import java.util.function.Function;

/**
 * Reads one node of a shape: {@code Person_.select(p -> p.name).forId(moa)}. {@code exec()} gives an {@link Optional},
 * which is empty when there is no such node.
 *
 * @param <T> what the row is given as: the interface of the shape, unless {@link #as} says something else
 * @param <N> the generated model of one node
 */
@CheckReturnValue
public final class SelectOne<T, N extends NodePath<N>> extends SelectQuery<SelectOne<T, N>, T, N, Optional<T>> {

    SelectOne(SelectModel query, Function<Route, N> model, Class<T> rowType) {
        super(query, model, rowType);
    }

    /** Reads one node. With {@code null} the query is about a node that does not exist, and finds nothing. */
    public SelectOne<T, N> forId(NodeReference id) {
        if (id == null) {
            return with(query.withTarget(new Target(null, null, true, true)));
        }
        NodeId subject = Ids.target(id);
        // A context without a value leaves no trace of an earlier null; the id of a node does.
        boolean nullSubject = !subject.context() && query.target().nullSubject();
        return with(query.withTarget(new Target(subject, null, true, nullSubject)));
    }

    /** Reads one node; the id is a full IRI or a prefixed name. */
    public SelectOne<T, N> forId(String id) {
        return forId(id == null ? null : Linked.iri(id));
    }

    /** Reads these nodes instead; the ids are full IRIs or prefixed names. */
    public Select<T, N> forIds(String... ids) {
        return many().forIds(ids);
    }

    /** Reads these nodes instead. */
    public Select<T, N> forIds(NodeReference... ids) {
        return many().forIds(ids);
    }

    /** Reads these nodes instead. An empty collection chooses none in particular, so every node is read. */
    public Select<T, N> forIds(Collection<? extends NodeReference> ids) {
        return many().forIds(ids);
    }

    /** Reads every node of the shape again. */
    public Select<T, N> forAll() {
        return many().forAll();
    }

    /** Asks for one node instead of a list. */
    public SelectOne<T, N> one() {
        Target target = query.target();
        return with(query.withLimit(1L)
                .withTarget(new Target(target.subject(), target.subjects(), true, target.nullSubject())));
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
    public <C> SelectOne<C, N> as(Class<C> type) {
        return new SelectOne<>(query, model, Checks.given(type, "The type"));
    }

    @Override
    SelectOne<T, N> with(SelectModel changed) {
        return new SelectOne<>(changed, model, rowType);
    }

    @Override
    Optional<T> read(Object answer) {
        Columns columns = Columns.of(query);
        RowType<T> type = columns.as(rowType);
        return Answers.row(answer, columns).map(row -> type.read(Answers.asked(row, query)));
    }

    private Select<T, N> many() {
        return new Select<>(query, model, rowType);
    }
}
