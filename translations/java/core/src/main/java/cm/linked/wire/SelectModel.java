package cm.linked.wire;

import cm.linked.Ref;
import cm.linked.shape.ShapeDefinition;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

/**
 * A select, and what a count or an ask is made from.
 *
 * @param shape the shape of the nodes; {@code null} only for an ask about a node of any shape
 * @param node the node that is read, where the paths of the query start
 * @param fields what is selected; {@code null} when no selection was made, which is not the same as an empty one
 * @param preloads the fields that components need, written after the selected ones
 * @param target which nodes are read
 * @param limit the greatest number of nodes, or {@code null}
 * @param offset the number of nodes to skip, or {@code null}
 * @param where the condition, or {@code null}
 * @param sort the keys to sort by
 * @param minus what is taken away
 * @param graphs the graphs to read from; empty for the default ones
 * @param transactionId the transaction, or {@code null}
 */
public record SelectModel(
        ShapeDefinition shape,
        PropertyPath node,
        List<Field> fields,
        List<Field> preloads,
        Target target,
        Long limit,
        Long offset,
        Term where,
        List<SortKey> sort,
        List<Minus> minus,
        List<String> graphs,
        String transactionId) {

    /** A select of every node of a shape, with nothing selected yet. */
    public static SelectModel of(ShapeDefinition shape) {
        return new SelectModel(
                shape,
                PropertyPath.start(),
                null,
                List.of(),
                Target.ALL,
                null,
                null,
                null,
                List.of(),
                List.of(),
                List.of(),
                null);
    }

    /**
     * Which nodes are read.
     *
     * @param subject one node, or {@code null}
     * @param subjects several nodes, or {@code null}
     * @param one whether one node is asked for
     * @param nullSubject whether a node was asked for that does not exist
     */
    public record Target(NodeId subject, List<String> subjects, boolean one, boolean nullSubject) {

        /** Every node of the shape. */
        public static final Target ALL = new Target(null, null, false, false);
    }

    /**
     * The id of a node, or the name of a context it is read from.
     *
     * @param value the id or the name
     * @param lookup looks up the node a context stands for here; {@code null} when it is an id
     */
    public record NodeId(String value, Supplier<Ref> lookup) {

        /** An id. */
        public NodeId(String value) {
            this(value, null);
        }

        /** Whether it is the name of a context. */
        public boolean context() {
            return lookup != null;
        }
    }

    /**
     * One selected item.
     *
     * @param path the path that is read; {@code null} for a computed field
     * @param value the expression of a computed field, or {@code null}
     * @param count whether the number of values is asked for, not the values
     * @param name the name of the field in the result, or {@code null}
     * @param shared the name of the node or value the path ends at, or {@code null}; paths with one name end at the same
     * @param filter a condition on the members along the path, or {@code null}
     * @param selection what is read of each node at the end of the path, or {@code null}
     */
    public record Field(
            PropertyPath path,
            Term value,
            boolean count,
            String name,
            String shared,
            Filter filter,
            SubSelect selection) {

        /** A field that is computed. */
        public static Field computed(Term value) {
            return new Field(null, value, false, null, null, null, null);
        }

        /** A path. */
        public static Field of(PropertyPath path) {
            return new Field(path, null, false, null, null, null, null);
        }

        /** The same field under a name. */
        public Field named(String newName) {
            return new Field(path, value, count, newName, shared, filter, selection);
        }

        /** The same field with another selection inside it. */
        public Field with(SubSelect newSelection) {
            return new Field(path, value, count, name, shared, filter, newSelection);
        }
    }

    /**
     * A condition on the members of one segment of a path.
     *
     * @param condition the condition
     * @param segment the position of the segment, from 0
     * @param scope the shape the condition is written for, or {@code null} for the one the select it stands in is on
     * @param member the member, where the paths of the condition about it start
     * @param read the shape the members are read as
     */
    public record Filter(
            Term condition, int segment, ShapeDefinition scope, PropertyPath member, ShapeDefinition read) {}

    /**
     * What is read of each node at the end of a path.
     *
     * @param shape the shape the nodes are read as
     * @param node such a node, where the paths of the fields start
     * @param fields what is selected
     * @param limit the greatest number of nodes, or {@code null}
     * @param offset the number of nodes to skip, or {@code null}
     * @param sort the keys to sort by
     * @param preload whether a component asks for it, rather than the select itself
     */
    public record SubSelect(
            ShapeDefinition shape,
            PropertyPath node,
            List<Field> fields,
            Long limit,
            Long offset,
            List<SortKey> sort,
            boolean preload) {

        /** The same with other fields. */
        public SubSelect with(List<Field> newFields) {
            return new SubSelect(shape, node, newFields, limit, offset, sort, preload);
        }
    }

    /**
     * One key to sort by.
     *
     * @param path the path; {@code null} for a computed key
     * @param value the expression of a computed key, or {@code null}
     * @param filter a condition on the members along the path, or {@code null}
     * @param direction {@code ASC} or {@code DESC}
     */
    public record SortKey(PropertyPath path, Term value, Filter filter, String direction) {}

    /** Something that takes nodes away from the result. */
    public sealed interface Minus {

        /**
         * Nodes of a shape.
         *
         * @param shape the shape
         */
        record OfShape(ShapeDefinition shape) implements Minus {}

        /**
         * Nodes that meet a condition.
         *
         * @param condition the condition
         */
        record Matching(Term condition) implements Minus {}

        /**
         * Nodes that have a value for each of these paths.
         *
         * @param paths the paths
         */
        record Having(List<PropertyPath> paths) implements Minus {}
    }

    /** A copy with this selection. */
    public SelectModel withFields(List<Field> value) {
        return new SelectModel(
                shape, node, value, preloads, target, limit, offset, where, sort, minus, graphs, transactionId);
    }

    /** A copy with one more preload. */
    public SelectModel withPreload(Field value) {
        return new SelectModel(
                shape,
                node,
                fields,
                plus(preloads, value),
                target,
                limit,
                offset,
                where,
                sort,
                minus,
                graphs,
                transactionId);
    }

    /** A copy with this target. */
    public SelectModel withTarget(Target value) {
        return new SelectModel(
                shape, node, fields, preloads, value, limit, offset, where, sort, minus, graphs, transactionId);
    }

    /** A copy with this limit. */
    public SelectModel withLimit(Long value) {
        return new SelectModel(
                shape, node, fields, preloads, target, value, offset, where, sort, minus, graphs, transactionId);
    }

    /** A copy with this offset. */
    public SelectModel withOffset(Long value) {
        return new SelectModel(
                shape, node, fields, preloads, target, limit, value, where, sort, minus, graphs, transactionId);
    }

    /** A copy with this condition. */
    public SelectModel withWhere(Term value) {
        return new SelectModel(
                shape, node, fields, preloads, target, limit, offset, value, sort, minus, graphs, transactionId);
    }

    /** A copy with these sort keys. */
    public SelectModel withSort(List<SortKey> value) {
        return new SelectModel(
                shape, node, fields, preloads, target, limit, offset, where, value, minus, graphs, transactionId);
    }

    /** A copy with one more thing taken away. */
    public SelectModel withMinus(Minus value) {
        return new SelectModel(
                shape,
                node,
                fields,
                preloads,
                target,
                limit,
                offset,
                where,
                sort,
                plus(minus, value),
                graphs,
                transactionId);
    }

    /** A copy that reads from these graphs. */
    public SelectModel withGraphs(List<String> value) {
        return new SelectModel(
                shape, node, fields, preloads, target, limit, offset, where, sort, minus, value, transactionId);
    }

    /** A copy in this transaction. */
    public SelectModel withTransactionId(String value) {
        return new SelectModel(shape, node, fields, preloads, target, limit, offset, where, sort, minus, graphs, value);
    }

    private static <T> List<T> plus(List<T> list, T item) {
        List<T> longer = new ArrayList<>(list);
        longer.add(item);
        return List.copyOf(longer);
    }
}
