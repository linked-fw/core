package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.Depth;
import cm.linked.wire.Encoder;
import cm.linked.wire.GroupModel;
import cm.linked.wire.GroupModel.GroupSort;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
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
 *
 * @param <T> what a row is given as: a {@link Row}, unless {@link #as} says something else
 */
@CheckReturnValue
public final class GroupedSelect<T> extends Query<List<T>> {

    private final GroupModel query;
    private final Class<T> rowType;

    private GroupedSelect(GroupModel query, Class<T> rowType) {
        this.query = query;
        this.rowType = rowType;
    }

    static GroupedSelect<Row> of(SelectModel select, List<String> keys) {
        return Depth.guard(() -> {
            GroupRules.check(select, keys);
            return new GroupedSelect<>(
                    new GroupModel(select, keys, null, List.of(), select.transactionId()), Row.class);
        });
    }

    /** Keeps only the groups of which a field meets a condition. A second one is added to the first. */
    public GroupedSelect<T> having(
            String field, Function<? super AnyExpression, ? extends BooleanExpression> condition) {
        Term added = Terms.condition(condition, new AnyExpression(valueOf(find(field))));
        Term having = query.having() == null ? added : new Term.Binary("and", query.having(), added);
        return new GroupedSelect<>(
                new GroupModel(query.select(), query.keys(), having, query.sort(), query.transactionId()), rowType);
    }

    /** Sorts the groups by fields, smallest first. */
    public GroupedSelect<T> orderBy(String... fields) {
        return orderBy(Order.ASC, fields);
    }

    /** Sorts the groups by a field. */
    public GroupedSelect<T> orderBy(String field, Order order) {
        return orderBy(order, field);
    }

    /** Sorts the groups by fields, all in one direction. */
    public GroupedSelect<T> orderBy(Order order, String... fields) {
        List<GroupSort> sort = new ArrayList<>();
        for (String field : fields) {
            find(field);
            sort.add(new GroupSort(field, order.name()));
        }
        return new GroupedSelect<>(
                new GroupModel(query.select(), query.keys(), query.having(), sort, query.transactionId()), rowType);
    }

    /** Reads at most so many groups. */
    public GroupedSelect<T> limit(long count) {
        return with(query.select().withLimit(Checks.count(count, "The limit")));
    }

    /** Skips so many groups. */
    public GroupedSelect<T> offset(long count) {
        return with(query.select().withOffset(Checks.count(count, "The offset")));
    }

    /** Reads from these graphs, by name. */
    public GroupedSelect<T> from(String... graphs) {
        return with(query.select().withGraphs(Checks.graphs(graphs)));
    }

    @Override
    public ShapeDefinition shape() {
        return query.select().shape();
    }

    @Override
    public Set<QueryFeature> requires() {
        return Features.with(QueryFeature.GROUP_BY, Features.of(query.select(), query.having(), super.requires()));
    }

    @Override
    public String transactionId() {
        return query.transactionId();
    }

    @Override
    public String toJson() {
        return Encoder.encode(query);
    }

    /** The rows as records, with a component for each name that is wanted. */
    public <C> GroupedSelect<C> as(Class<C> type) {
        return new GroupedSelect<>(query, Checks.given(type, "The type"));
    }

    @Override
    GroupedSelect<T> withTransactionId(String id) {
        return new GroupedSelect<>(query.withTransactionId(id), rowType);
    }

    @Override
    public boolean readsNobody() {
        return query.select().target().nullSubject();
    }

    @Override
    Object nobody() {
        return List.of();
    }

    @Override
    Object send(Dataset dataset) {
        return dataset.readQuery(this);
    }

    @Override
    void checkReadable() {
        Columns.ofGroups(query.select()).as(rowType);
    }

    /** Not an empty list, which says that there are none. */
    @Override
    List<T> notReady() {
        return null;
    }

    @Override
    List<T> read(Object answer) {
        Columns columns = Columns.ofGroups(query.select());
        RowType<T> type = columns.as(rowType);
        return Answers.rows(answer, columns).stream().map(type::read).toList();
    }

    private GroupedSelect<T> with(SelectModel select) {
        return new GroupedSelect<>(
                new GroupModel(select, query.keys(), query.having(), query.sort(), query.transactionId()), rowType);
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
