package cm.linked.query;

import cm.linked.shape.NodeKind;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** What the rows of an answer hold, by the keys the core gives them. It is worked out from the query. */
final class Columns {

    private static final Set<NodeKind> NODES = Set.of(NodeKind.IRI, NodeKind.BLANK_NODE, NodeKind.BLANK_NODE_OR_IRI);

    /** How far down the nodes inside a written node are read back: a list spelled out cell by cell can go on. */
    private static final int DEEPEST = 50;

    /** A node of which only the id is known. */
    static final Columns NODE = new Columns(null, true);

    private final ShapeDefinition shape;
    private final boolean identified;
    private boolean echo;
    private final Map<String, Column> columns = new LinkedHashMap<>();
    private final Map<Class<?>, RowType<?>> types = new ConcurrentHashMap<>();

    private Columns(ShapeDefinition shape, boolean identified) {
        this.shape = shape;
        this.identified = identified;
    }

    /** One entry of a row. */
    sealed interface Column {}

    /** The values of a property: literals, or for a property of any kind also nodes. */
    record Values(PropertyDefinition property, boolean many) implements Column {

        /** Whether the shape says that there is a value. */
        boolean isRequired() {
            return property.minCount() != null && property.minCount() > 0;
        }
    }

    /**
     * The nodes a relation leads to, as rows of their own.
     *
     * @param apart whether no other field over the relation adds to these rows, as they are named
     */
    record Nodes(PropertyDefinition property, boolean many, Columns rows, boolean apart) implements Column {

        Nodes(PropertyDefinition property, boolean many, Columns rows) {
            this(property, many, rows, false);
        }
    }

    /** A number of values. */
    record Size() implements Column {}

    /** A computed value: of this datatype, or of whatever type it has when that is {@code null}. */
    record Computed(String datatype) implements Column {}

    /** The columns of a select. */
    static Columns of(SelectModel query) {
        Columns row = new Columns(query.shape(), true);
        if (query.fields() != null) {
            query.fields().forEach(row::add);
        }
        query.preloads().forEach(row::add);
        return row;
    }

    /** The columns of a grouped select. They are all named, and there is no node to give an id. */
    static Columns ofGroups(SelectModel query) {
        Columns row = new Columns(query.shape(), false);
        for (Field field : query.fields()) {
            row.put(key(field.name()), grouped(field, query.shape()));
        }
        return row;
    }

    private static Column grouped(Field field, ShapeDefinition shape) {
        if (field.count()) {
            return new Size();
        } else if (field.value() != null) {
            return computed(field.value());
        }
        // A node with several values of a key is in several groups, and each group has one of them.
        Column key = column(field.path().last(), shape);
        return key instanceof Nodes nodes
                ? new Nodes(nodes.property, false, nodes.rows)
                : new Values(((Values) key).property, false);
    }

    /**
     * A count is always there. The smallest and the largest value of a property, and one of a context
     * or of a node around, have its datatype.
     */
    private static Column computed(Term value) {
        PropertyDefinition property = null;
        if (value instanceof Term.Context context) {
            property = context.property();
        } else if (value instanceof Term.Path path) {
            property = path.path().last();
        } else if (value instanceof Term.Aggregate aggregate) {
            if (aggregate.name().equals("count")) {
                return new Size();
            }
            property = Set.of("min", "max").contains(aggregate.name()) && aggregate.argument() instanceof Term.Path path
                    ? path.path().last()
                    : null;
        }
        return new Computed(property == null ? null : property.datatype());
    }

    /** What comes back of a write: what was given. */
    static Columns of(Data.Description data, ShapeDefinition shape) {
        return of(data, shape, 0);
    }

    private static Columns of(Data.Description data, ShapeDefinition shape, int depth) {
        Columns row = new Columns(shape, true);
        row.echo = true;
        data.properties().forEach((label, value) -> {
            PropertyDefinition property = shape.property(label);
            row.columns.put(label, written(property, value, depth));
        });
        return row;
    }

    private static Column written(PropertyDefinition property, Data value, int depth) {
        Column plain = column(property, null);
        if (!(plain instanceof Nodes nodes) || depth == DEEPEST) {
            return plain;
        }
        List<Data.Description> described = new ArrayList<>();
        if (value instanceof Data.Items items) {
            for (Data item : items.items()) {
                if (item instanceof Data.Description description) {
                    described.add(description);
                }
            }
        } else if (value instanceof Data.Description description) {
            described.add(description);
        }
        for (Data.Description description : described) {
            ShapeDefinition shape = description.shape() == null ? nodes.rows.shape : description.shape();
            nodes.rows.columns.putAll(of(description, shape, depth + 1).columns);
        }
        return nodes;
    }

    /** The shape of the nodes the rows are about. */
    ShapeDefinition shape() {
        return shape;
    }

    /** Whether the rows repeat what was written, where no value is not the same as an empty list. */
    boolean echo() {
        return echo;
    }

    /** Whether a row has the id of a node. */
    boolean identified() {
        return identified;
    }

    /** How the rows are given as this type, which is worked out once. */
    @SuppressWarnings("unchecked")
    <T> RowType<T> as(Class<T> type) {
        RowType<?> known = types.get(type);
        if (known == null) {
            known = RowType.of(type, this);
            types.put(type, known);
        }
        return (RowType<T>) known;
    }

    Set<String> keys() {
        return Collections.unmodifiableSet(columns.keySet());
    }

    Column get(String key) {
        return columns.get(key);
    }

    /** Whether there can be several values under this key. */
    boolean many(String key) {
        Column column = columns.get(key);
        return column instanceof Nodes nodes ? nodes.many() : column instanceof Values values && values.many();
    }

    Collection<Map.Entry<String, Column>> entries() {
        return columns.entrySet();
    }

    private void add(Field field) {
        if (field.value() != null) {
            put(key(field.name() == null ? "expr" : field.name()), computed(field.value()));
            return;
        }
        List<PropertyDefinition> path = field.path().segments();
        if (path.isEmpty()) {
            put(key(field.name() == null ? "id" : field.name()), new Nodes(null, false, new Columns(shape, true)));
            return;
        }
        PropertyDefinition last = path.get(path.size() - 1);
        if (field.count()) {
            put(key(field.name() == null ? last.label() : field.name()), new Size());
            return;
        }
        Columns row = this;
        for (int i = 0; i < path.size() - 1; i++) {
            row = row.through(path.get(i), path.get(i + 1).declaringShape());
        }
        if (field.selection() != null) {
            Columns nested = field.name() == null
                    ? row.through(last, field.selection().shape())
                    : new Columns(field.selection().shape(), true);
            field.selection().fields().forEach(nested::add);
            if (field.name() != null) {
                row.put(key(field.name()), new Nodes(last, !last.isSingle(), nested, true));
            }
            return;
        }
        Column column = column(last, row.shape);
        String key = key(field.name() == null ? last.label() : field.name());
        if (column instanceof Nodes nodes && field.name() != null && field.filter() != null) {
            row.put(key, new Nodes(last, nodes.many, nodes.rows, true));
        } else if (column instanceof Nodes nodes) {
            // Paths that go on from here have the nodes under the label, and this name is not used then.
            if (row.columns.get(last.label()) instanceof Nodes known && known.property == last) {
                return;
            }
            row.put(key, nodes);
        } else {
            row.put(key, column);
        }
    }

    /** The rows of the nodes a relation leads to, which several fields can add to. */
    private Columns through(PropertyDefinition relation, ShapeDefinition read) {
        Columns rows = null;
        for (Map.Entry<String, Column> entry : List.copyOf(columns.entrySet())) {
            if (entry.getValue() instanceof Nodes nodes && nodes.property == relation && !nodes.apart) {
                rows = nodes.rows;
                if (!entry.getKey().equals(relation.label())) {
                    columns.remove(entry.getKey());
                }
            }
        }
        ShapeDefinition own = relation.valueShape();
        ShapeDefinition known = rows == null ? own : rows.shape;
        ShapeDefinition nearest = known == null || (read != null && read.isOrExtends(known)) ? read : known;
        Columns wider = new Columns(nearest, true);
        if (rows != null) {
            wider.columns.putAll(rows.columns);
        }
        if (rows != null) {
            columns.remove(relation.label());
        }
        put(relation.label(), new Nodes(relation, !relation.isSingle(), wider));
        return wider;
    }

    private void put(String key, Column column) {
        Column other = columns.putIfAbsent(key, column);
        if (other != null && !other.equals(column)) {
            throw new UnsupportedOperationException(
                    "Two fields of the select come back as '" + key + "'. Give one of them another name with as(…).");
        }
    }

    private static Column column(PropertyDefinition property, ShapeDefinition around) {
        if (property == null) {
            return new Nodes(null, false, new Columns(around, true));
        }
        boolean many = !property.isSingle();
        return isRelation(property)
                ? new Nodes(property, many, new Columns(property.valueShape(), true))
                : new Values(property, many || property.list());
    }

    /** Whether the values of a property are nodes, and no lists of them. */
    static boolean isRelation(PropertyDefinition property) {
        return !property.list()
                && (property.valueShape() != null
                        || property.valueClass() != null
                        || property.nodeKind() != null && NODES.contains(property.nodeKind()));
    }

    /** The key of a name: the core keeps what is after the last dot. */
    private static String key(String name) {
        return name.substring(name.lastIndexOf('.') + 1);
    }
}
