package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Encoder;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.Minus;
import cm.linked.wire.SelectModel.NodeId;
import cm.linked.wire.SelectModel.SortKey;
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
 * @param <N> the generated model of one node
 */
public final class Select<N extends NodePath<N>> implements Query, Fragment {

    private final SelectModel query;
    private final Function<Route, N> model;

    Select(ShapeDefinition shape, Function<Route, N> model) {
        this(SelectModel.of(shape), model);
    }

    private Select(SelectModel query, Function<Route, N> model) {
        this.query = query;
        this.model = model;
    }

    /** Selects one property, or several with {@link Linked#fields}, in place of what was selected. */
    public Select<N> select(Function<? super N, ? extends Selection> selection) {
        Selection selected = Checks.call(selection, subject(), "The selection");
        return with(query.withFields(Checks.given(selected, "The selection").toFields()));
    }

    /** Selects several properties, in place of what was selected: {@code select(p -> p.name, p -> p.hobby)}. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    public final Select<N> select(
            Function<? super N, ? extends Selection> first,
            Function<? super N, ? extends Selection> second,
            Function<? super N, ? extends Selection>... more) {
        return select(Fields.each(first, second, more));
    }

    /** Selects properties by label, in place of what was selected. */
    public Select<N> select(String... paths) {
        return select(FieldSet.of(query.shape(), paths));
    }

    /** Selects the fields of a set, in place of what was selected. */
    public Select<N> select(FieldSet fields) {
        return with(query.withFields(Checks.given(fields, "The fields").toFields()));
    }

    /** Selects every property. */
    public Select<N> selectAll() {
        return with(query.withFields(FieldSet.labels(query.shape())));
    }

    /** Adds what a component needs of the nodes a relation leads to. */
    public Select<N> preload(String relation, Fragment component) {
        Field place = FieldSet.paths(query.shape(), relation).get(0);
        Route route = Route.start(query.shape());
        for (var segment : place.path().segments()) {
            route = route.then(segment);
        }
        return with(query.withPreload(SubSelect.preload(route, component).toField()));
    }

    /** Reads only nodes that meet a condition. A second one is added: {@code where(a).where(b)} is {@code where(a.and(b))}. */
    public Select<N> where(Function<? super N, ? extends Condition> condition) {
        return with(query.withWhere(Terms.both(query.where(), Terms.condition(condition, subject()))));
    }

    /** Leaves out the nodes that also have another shape. */
    public Select<N> minus(ShapeType<?, ?, ?> shape) {
        return with(query.withMinus(
                new Minus.OfShape(Checks.given(shape, "The shape").queried())));
    }

    /** Leaves out nodes: those that meet a condition, or that have a value for one path or for {@code fields(…)}. */
    public Select<N> minus(Function<? super N, ? extends Exclusion> excluded) {
        Exclusion exclusion = Checks.call(excluded, subject(), "What to leave out");
        if (exclusion instanceof Condition condition) {
            return with(query.withMinus(new Minus.Matching(Terms.whole(condition))));
        }
        List<PropertyPath> paths = new ArrayList<>();
        for (Selection item : SortKeys.items((Selection) exclusion)) {
            Route route = SortKeys.route(item);
            if (route == null || route.filter != null) {
                throw new IllegalArgumentException("minus takes a condition, or plain paths: a filter is "
                        + "lost here and a computed value has no form. Write the filter as a condition, such as "
                        + "p.friends().any(f -> …).");
            }
            paths.add(route.selectable());
        }
        return with(query.withMinus(new Minus.Having(paths)));
    }

    /** Sorts by a path or an expression, or by several with {@link Linked#fields}, smallest first. */
    public Select<N> orderBy(Function<? super N, ? extends Selection> keys) {
        return orderBy(keys, Order.ASC);
    }

    /** Sorts by a path or an expression, or by several with {@link Linked#fields}, all in one direction. */
    public Select<N> orderBy(Function<? super N, ? extends Selection> keys, Order order) {
        List<SortKey> sort = SortKeys.of(Checks.call(keys, subject(), "The order"), order);
        if (sort.isEmpty()) {
            throw new IllegalArgumentException("orderBy needs something to sort by; leave it out for no order.");
        }
        return with(query.withSort(sort));
    }

    /** Reads at most so many nodes. */
    public Select<N> limit(long count) {
        return with(query.withLimit(Checks.count(count, "The limit")));
    }

    /** Skips so many nodes. */
    public Select<N> offset(long count) {
        return with(query.withOffset(Checks.count(count, "The offset")));
    }

    /** Reads one node. With {@code null} the query is about a node that does not exist, and finds nothing. */
    public Select<N> forId(NodeReference id) {
        if (id == null) {
            return with(query.withTarget(new Target(null, null, true, true)));
        }
        NodeId subject = Ids.target(id);
        // A context without a value leaves no trace of an earlier null; the id of a node does.
        boolean nullSubject = !subject.context() && query.target().nullSubject();
        return with(query.withTarget(new Target(subject, null, true, nullSubject)));
    }

    /** Reads one node; the id is a full IRI or a prefixed name. */
    public Select<N> forId(String id) {
        return forId(id == null ? null : Linked.iri(id));
    }

    /** Reads these nodes; the ids are full IRIs or prefixed names. */
    public Select<N> forIds(String... ids) {
        return forIds(Checks.each("The ids", ids).stream().map(Linked::iri).toList());
    }

    /** Reads these nodes. */
    public Select<N> forIds(NodeReference... ids) {
        return forIds(Checks.each("The ids", ids));
    }

    /** Reads these nodes. An empty collection chooses none in particular, so every node is read. */
    public Select<N> forIds(Collection<? extends NodeReference> ids) {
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
    public Select<N> forAll() {
        return forIds(List.of());
    }

    /** Asks for one node instead of a list. */
    public Select<N> one() {
        Target target = query.target();
        return with(query.withLimit(1L)
                .withTarget(new Target(target.subject(), target.subjects(), true, target.nullSubject())));
    }

    /** Reads from these graphs, by name, instead of those the shape is read from. */
    public Select<N> from(String... graphs) {
        return with(query.withGraphs(Checks.graphs(graphs)));
    }

    /** Groups the rows by fields of the select, which all need a name. */
    public GroupedSelect groupBy(String... names) {
        return GroupedSelect.of(query, Checks.each("The names", names));
    }

    /** Asks for the number of nodes. What is selected, the order and the paging do not count. */
    public Count count() {
        return new Count(query);
    }

    /** Asks whether there is any node. What is selected, the order and the paging do not count. */
    public Ask exists() {
        return new Ask(query);
    }

    /** The same query inside a transaction. */
    public TransactionQuery inTransaction(String id) {
        return new TransactionQuery(id, transaction -> Encoder.encode(query.withTransactionId(transaction)));
    }

    @Override
    public String toJson() {
        return Encoder.encode(query);
    }

    @Override
    public FieldSet toFieldSet() {
        return new FieldSet(query.shape(), query.fields() == null ? List.of() : query.fields());
    }

    @Override
    public String toString() {
        return toJson();
    }

    private N subject() {
        return model.apply(Route.start(query.shape()));
    }

    private Select<N> with(SelectModel changed) {
        return new Select<>(changed, model);
    }
}
