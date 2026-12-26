package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.Encoder;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.Minus;
import cm.linked.wire.SelectModel.SortKey;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.function.Function;

/**
 * What selects of many nodes and of one have in common.
 *
 * @param <Q> the select itself
 * @param <T> what a row is given as
 * @param <N> the generated model of one node
 * @param <R> all rows
 */
abstract class SelectQuery<Q extends SelectQuery<Q, T, N, R>, T, N extends NodePath<N>, R> extends Query<R>
        implements Fragment {

    final SelectModel query;
    final Function<Route, N> model;
    final Class<T> rowType;

    SelectQuery(SelectModel query, Function<Route, N> model, Class<T> rowType) {
        this.query = query;
        this.model = model;
        this.rowType = rowType;
    }

    /** Selects one property, or several with {@link Linked#fields}, in place of what was selected. */
    public final Q select(Function<? super N, ? extends Selection> selection) {
        Selection selected = Checks.call(selection, subject(), "The selection");
        return with(query.withFields(Checks.given(selected, "The selection").toFields(query.node())));
    }

    /** Selects the fields of a set, in place of what was selected. */
    public final Q select(FieldSet fields) {
        return with(query.withFields(Checks.given(fields, "The fields").toFields(query.node())));
    }

    /** Selects every property. */
    public final Q selectAll() {
        return with(query.withFields(FieldSet.labels(query.shape())));
    }

    /** Adds what a component needs of the nodes a relation leads to. */
    public final Q preload(String relation, Fragment component) {
        Field place = FieldSet.paths(query.shape(), relation).get(0);
        Route route = Route.start(query.node(), query.shape());
        for (var segment : place.path().segments()) {
            route = route.then(segment);
        }
        return with(query.withPreload(SubSelect.preload(route, component).toField()));
    }

    /** Reads only nodes that meet a condition. A second one is added: {@code where(a).where(b)} is {@code where(a.and(b))}. */
    public final Q where(Function<? super N, ? extends Condition> condition) {
        return with(query.withWhere(Terms.both(query.where(), Terms.condition(condition, subject()))));
    }

    /** Leaves out the nodes that also have another shape. */
    public final Q minus(ShapeType<?, ?, ?, ?> shape) {
        return with(query.withMinus(
                new Minus.OfShape(Checks.given(shape, "The shape").queried())));
    }

    /** Leaves out nodes: those that meet a condition, or that have a value for one path or for {@code fields(…)}. */
    public final Q minus(Function<? super N, ? extends Exclusion> excluded) {
        Exclusion exclusion = Checks.call(excluded, subject(), "What to leave out");
        // A property says here that there is a value, whatever its type.
        if (exclusion instanceof Condition condition && !(exclusion instanceof BooleanPath)) {
            return with(query.withMinus(new Minus.Matching(Terms.whole(condition))));
        }
        List<PropertyPath> paths = new ArrayList<>();
        for (Selection item : SortKeys.items((Selection) exclusion)) {
            Route route = SortKeys.route(item);
            if (route == null || route.filter != null) {
                throw new IllegalArgumentException("minus takes a condition, or plain paths: a filter "
                        + "has no place here, and a computed value has no form. Write the filter as a condition, such as "
                        + "p.friends().some(f -> …).");
            }
            paths.add(route.selectable());
        }
        return with(query.withMinus(new Minus.Having(paths)));
    }

    /** Sorts by a path or an expression, or by several with {@link Linked#fields}, smallest first. */
    public final Q orderBy(Function<? super N, ? extends Selection> keys) {
        return orderBy(keys, Order.ASC);
    }

    /** Sorts by a path or an expression, or by several with {@link Linked#fields}, all in one direction. */
    public final Q orderBy(Function<? super N, ? extends Selection> keys, Order order) {
        List<SortKey> sort = SortKeys.of(Checks.call(keys, subject(), "The order"), order);
        if (sort.isEmpty()) {
            throw new IllegalArgumentException("orderBy needs something to sort by; leave it out for no order.");
        }
        return with(query.withSort(sort));
    }

    /** Reads at most so many nodes. */
    public final Q limit(long count) {
        return with(query.withLimit(Checks.count(count, "The limit")));
    }

    /** Skips so many nodes. */
    public final Q offset(long count) {
        return with(query.withOffset(Checks.count(count, "The offset")));
    }

    /** Reads from these graphs, by name, instead of those the shape is read from. */
    public final Q from(String... graphs) {
        return with(query.withGraphs(Checks.graphs(graphs)));
    }

    /** Asks for the number of nodes. What is selected, the order and the paging do not count. */
    public final Count count() {
        return new Count(query);
    }

    /** Asks whether there is any node. What is selected, the order and the paging do not count. */
    public final Ask exists() {
        return new Ask(query);
    }

    @Override
    public final ShapeDefinition shape() {
        return query.shape();
    }

    @Override
    public final Set<QueryFeature> requires() {
        return Features.of(query, super.requires());
    }

    @Override
    public final String transactionId() {
        return query.transactionId();
    }

    @Override
    final Q withTransactionId(String id) {
        return with(query.withTransactionId(id));
    }

    @Override
    public final boolean readsNobody() {
        return query.target().nullSubject();
    }

    @Override
    final Object nobody() {
        return query.target().one() ? null : List.of();
    }

    @Override
    final Object send(Dataset dataset) {
        return dataset.readQuery(this);
    }

    @Override
    final void checkReadable() {
        Columns.of(query).as(rowType);
    }

    @Override
    public final String toJson() {
        return Encoder.encode(query);
    }

    @Override
    public final FieldSet toFieldSet() {
        return new FieldSet(query.shape(), query.node(), query.fields() == null ? List.of() : query.fields());
    }

    final N subject() {
        return model.apply(Route.start(query.node(), query.shape()));
    }

    /** The same kind of select with another model. */
    abstract Q with(SelectModel changed);
}
