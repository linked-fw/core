package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.SortKey;
import java.util.List;
import java.util.function.Function;

/**
 * What is read of each node a relation leads to, with its own order and paging: {@code p.friends().select(f ->
 * f.name).orderBy(f -> f.name).limit(3)}.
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

    /** What a callback selects of a member. */
    static <N extends NodePath<N>> List<Field> fields(
            ShapeDefinition shape, Function<Route, N> model, Function<? super N, ? extends Selection> selection) {
        Route member = Route.start(shape);
        return Scopes.forMember(
                Fields.nested(Checks.<N, Selection>call(selection, model.apply(member), "The selection")), member.path);
    }

    static Selection.Item preload(Route route, Fragment component) {
        route.checkFilteredLast("a component");
        FieldSet fields = Checks.given(component, "The component to preload").toFieldSet();
        SelectModel.SubSelect selection =
                new SelectModel.SubSelect(fields.shape(), fields.toFields(), null, null, List.of(), true);
        return new Preload(new Field(route.selectable(), null, false, null, route.filter, selection));
    }

    /** At most so many nodes for each subject. */
    public SubSelect<N> limit(long count) {
        return with(Checks.count(count, "The limit"), selection.offset(), selection.sort());
    }

    /** Skips so many nodes for each subject. */
    public SubSelect<N> offset(long count) {
        return with(selection.limit(), Checks.count(count, "The offset"), selection.sort());
    }

    /** Sorts by a property, or several with {@link Linked#fields}, smallest first. */
    public SubSelect<N> orderBy(Function<? super N, ? extends Selection> keys) {
        return orderBy(keys, Order.ASC);
    }

    /** Sorts by a property, or several with {@link Linked#fields}. */
    public SubSelect<N> orderBy(Function<? super N, ? extends Selection> keys, Order order) {
        Route member = Route.start(route.shape);
        List<SortKey> sort = SortKeys.of(Checks.<N, Selection>call(keys, model.apply(member), "The order"), order);
        for (SortKey key : sort) {
            if (key.path() != null) {
                Scopes.check(key.path(), member.path);
            }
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
