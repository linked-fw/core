package cm.linked.query;

import cm.linked.wire.SelectModel.SortKey;
import cm.linked.wire.Term;
import java.util.ArrayList;
import java.util.List;

/** Reads what a sort callback returned. */
final class SortKeys {

    private SortKeys() {}

    static List<SortKey> of(Selection selection, Order order) {
        String direction = Checks.given(order, "The order").name();
        List<SortKey> keys = new ArrayList<>();
        for (Selection item : items(selection)) {
            Route route = route(item);
            if (route != null) {
                keys.add(new SortKey(route.selectable(), null, route.sortFilter(), direction));
            } else if (item instanceof Expression expression && !(expression.term() instanceof Term.Aggregate)) {
                keys.add(new SortKey(null, expression.term(), null, direction));
            } else {
                throw new IllegalArgumentException(
                        "orderBy takes paths and expressions. To sort by a number of values, "
                                + "a min or a max, group the select first: select(…).groupBy(\"node\").orderBy(\"n\", DESC).");
            }
        }
        return keys;
    }

    /** The selections one by one. */
    static List<Selection> items(Selection selection) {
        return selection instanceof Fields fields ? fields.items() : List.of(Checks.given(selection, "The selection"));
    }

    /** The place a plain path stands for, or {@code null} for anything else. */
    static Route route(Selection item) {
        if (item instanceof Expression expression) {
            return expression.route;
        } else if (item instanceof NodePath<?> node) {
            return node.route;
        } else if (item instanceof NodeSetPath<?, ?> nodes) {
            return nodes.route;
        } else if (item instanceof ValueSetPath<?, ?, ?> values) {
            return values.route;
        } else if (item instanceof AnySetPath values) {
            return values.route;
        } else if (item instanceof ListPath list) {
            return list.route;
        }
        return null;
    }
}
