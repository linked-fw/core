package cm.linked.query;

import cm.linked.wire.Encoder;
import cm.linked.wire.GroupModel;
import cm.linked.wire.GroupModel.GroupSort;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;

/**
 * A select with one row for each group.
 *
 * <pre>{@code
 * Person_.select(p -> fields(p.hobby.as("hobby"), count().as("n")))
 *         .groupBy("hobby")
 *         .having("n", n -> n.gt(1))
 *         .orderBy("n", DESC);
 * }</pre>
 */
public final class GroupedSelect implements Query {

    private final GroupModel query;

    private GroupedSelect(GroupModel query) {
        this.query = query;
    }

    static GroupedSelect of(SelectModel select, List<String> keys) {
        GroupRules.check(select, keys);
        return new GroupedSelect(new GroupModel(select, keys, null, List.of(), select.transactionId()));
    }

    /** Keeps only the groups of which a field meets a condition. A second one is added to the first. */
    public GroupedSelect having(String field, Function<? super AnyExpression, ? extends BooleanExpression> condition) {
        Term added = Checks.given(condition.apply(new AnyExpression(valueOf(find(field)))), "The condition")
                .term();
        Term having = query.having() == null ? added : new Term.Binary("and", query.having(), added);
        return new GroupedSelect(
                new GroupModel(query.select(), query.keys(), having, query.sort(), query.transactionId()));
    }

    /** Sorts the groups by fields, smallest first. */
    public GroupedSelect orderBy(String... fields) {
        return orderBy(Order.ASC, fields);
    }

    /** Sorts the groups by a field. */
    public GroupedSelect orderBy(String field, Order order) {
        return orderBy(order, field);
    }

    /** Sorts the groups by fields, all in one direction. */
    public GroupedSelect orderBy(Order order, String... fields) {
        List<GroupSort> sort = new ArrayList<>();
        for (String field : fields) {
            find(field);
            sort.add(new GroupSort(field, order.name()));
        }
        return new GroupedSelect(
                new GroupModel(query.select(), query.keys(), query.having(), sort, query.transactionId()));
    }

    /** Reads at most so many groups. */
    public GroupedSelect limit(int count) {
        return with(query.select().withLimit(Checks.notNegative(count, "The limit")));
    }

    /** Skips so many groups. */
    public GroupedSelect offset(int count) {
        return with(query.select().withOffset(Checks.notNegative(count, "The offset")));
    }

    /** Reads from these graphs, by name. */
    public GroupedSelect from(String... graphs) {
        return with(query.select().withGraphs(Checks.graphs(graphs)));
    }

    /** The same query inside a transaction. */
    public GroupedSelect inTransaction(String id) {
        return new GroupedSelect(new GroupModel(
                query.select(),
                query.keys(),
                query.having(),
                query.sort(),
                Checks.transaction(query.transactionId(), id)));
    }

    @Override
    public String toJson() {
        return Encoder.encode(query);
    }

    @Override
    public String toString() {
        return toJson();
    }

    private GroupedSelect with(SelectModel select) {
        return new GroupedSelect(
                new GroupModel(select, query.keys(), query.having(), query.sort(), query.transactionId()));
    }

    private Field find(String name) {
        return GroupRules.field(query.select(), name);
    }

    private static Term valueOf(Field field) {
        if (field.value() != null) {
            return field.value();
        }
        Term path = new Term.Path(field.path());
        return field.count() ? new Term.Aggregate("count", path) : path;
    }
}
