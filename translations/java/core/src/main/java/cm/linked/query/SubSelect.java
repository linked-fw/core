package cm.linked.query;

import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.SortKey;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;

/**
 * What is read of each node a relation leads to, with its own order and paging: {@code p.friends().select(f ->
 * f.name).orderBy("name").limit(3)}.
 *
 * @param <N> the generated model of the nodes
 */
public final class SubSelect<N extends NodePath<N>> extends Selection.Item {

    private final Route route;
    private final Function<Route, N> model;
    private final SelectModel.SubSelect selection;

    SubSelect(Route route, Function<Route, N> model, List<Field> fields) {
        this(route, model, new SelectModel.SubSelect(route.shape, fields, null, null, List.of(), false));
    }

    private SubSelect(Route route, Function<Route, N> model, SelectModel.SubSelect selection) {
        this.route = route;
        this.model = model;
        this.selection = selection;
    }

    static Selection.Item preload(Route route, Fragment component) {
        route.checkUnfiltered();
        FieldSet fields = Checks.given(component, "The component to preload").toFieldSet();
        SelectModel.SubSelect selection =
                new SelectModel.SubSelect(fields.shape(), fields.toFields(), null, null, List.of(), true);
        return new Preload(new Field(route.selectable(), null, false, null, null, selection));
    }

    /** At most so many nodes for each subject. */
    public SubSelect<N> limit(long count) {
        return with(Checks.count(count, "The limit"), selection.offset(), selection.sort());
    }

    /** Skips so many nodes for each subject. */
    public SubSelect<N> offset(long count) {
        return with(selection.limit(), Checks.count(count, "The offset"), selection.sort());
    }

    /** Sorts by properties, by label, smallest first. */
    public SubSelect<N> orderBy(String... labels) {
        return orderBy(Order.ASC, labels);
    }

    /** Sorts by a property, by label. */
    public SubSelect<N> orderBy(String label, Order order) {
        return orderBy(order, label);
    }

    /** Sorts by properties, by label, all in one direction. */
    public SubSelect<N> orderBy(Order order, String... labels) {
        List<SortKey> keys = new ArrayList<>();
        for (Field field : FieldSet.paths(route.shape, labels)) {
            keys.add(new SortKey(field.path(), null, null, order.name()));
        }
        return sorted(keys);
    }

    /** Sorts by a property, or several with {@link Linked#fields}, smallest first. */
    public SubSelect<N> orderBy(Function<? super N, ? extends Selection> keys) {
        return orderBy(keys, Order.ASC);
    }

    /** Sorts by a property, or several with {@link Linked#fields}. */
    public SubSelect<N> orderBy(Function<? super N, ? extends Selection> keys, Order order) {
        return sorted(SortKeys.of(
                Checks.<N, Selection>call(keys, model.apply(Route.start(route.shape)), "The order"), order));
    }

    private SubSelect<N> sorted(List<SortKey> sort) {
        for (SortKey key : sort) {
            if (key.path() == null || key.path().length() != 1 || key.filter() != null) {
                throw new IllegalArgumentException("A select on a relation sorts by its own properties only: the JSON "
                        + "names each by its label. A longer path, a filter or a computed value works in the orderBy "
                        + "of the query itself.");
            }
        }
        return with(selection.limit(), selection.offset(), List.copyOf(sort));
    }

    private SubSelect<N> with(Long limit, Long offset, List<SortKey> sort) {
        return new SubSelect<>(
                route,
                model,
                new SelectModel.SubSelect(selection.shape(), selection.fields(), limit, offset, sort, false));
    }

    @Override
    Field toField() {
        return new Field(route.selectable(), null, false, null, route.filter, selection);
    }

    /** A relation with what a component needs of it. */
    private static final class Preload extends Selection.Item {

        private final Field field;

        private Preload(Field field) {
            this.field = field;
        }

        @Override
        Field toField() {
            return field;
        }
    }
}
