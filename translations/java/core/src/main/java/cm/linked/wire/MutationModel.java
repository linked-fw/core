package cm.linked.wire;

import cm.linked.shape.ShapeDefinition;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * A create, update, upsert or delete.
 *
 * @param operation which of them, as it is written
 * @param shape the shape of the nodes; {@code null} for a delete of nodes of any shape
 * @param node the node that is changed, where the paths in the data and the condition start
 * @param mode how the nodes are chosen, as it is written; {@code null} for a create
 * @param data what is written; {@code null} for a delete
 * @param targetId the node to change, for the mode {@code for}
 * @param ids the nodes to delete, for the modes {@code ids} and {@code shapeless}
 * @param keepIncoming whether a delete keeps the links of other nodes to these; only a sync of shapes asks for it
 * @param where the condition, for the mode {@code where}
 * @param transactionId the transaction, or {@code null}
 */
public record MutationModel(
        String operation,
        ShapeDefinition shape,
        PropertyPath node,
        String mode,
        Data.Description data,
        SelectModel.NodeId targetId,
        List<SelectModel.NodeId> ids,
        boolean keepIncoming,
        Term where,
        String transactionId) {

    /** A mutation without paths of the node it changes. */
    public static MutationModel of(
            String operation,
            ShapeDefinition shape,
            String mode,
            Data.Description data,
            List<SelectModel.NodeId> ids,
            boolean keepIncoming) {
        return new MutationModel(
                operation, shape, PropertyPath.start(), mode, data, null, ids, keepIncoming, null, null);
    }

    /** The same mutation, for the nodes that meet this condition instead of all. */
    public MutationModel withWhere(Term condition) {
        return new MutationModel(
                operation, shape, node, "where", data, targetId, ids, keepIncoming, condition, transactionId);
    }

    /** The same mutation in a transaction. */
    public MutationModel withTransactionId(String id) {
        return new MutationModel(operation, shape, node, mode, data, targetId, ids, keepIncoming, where, id);
    }

    /** What a property is set to. */
    public sealed interface Data {

        /**
         * One value: a plain value, a node, a context or an expression.
         *
         * @param term the value
         */
        record Single(Term term) implements Data {}

        /**
         * A node described by its properties.
         *
         * @param id the id to give the node, or {@code null}
         * @param shape the shape to write with it, or {@code null} when the property says it
         * @param properties the values by label, in the order they were given
         */
        record Description(String id, ShapeDefinition shape, Map<String, Data> properties) implements Data {}

        /**
         * All values of a property that has many, or the members of a list.
         *
         * @param items the values
         */
        record Items(List<Data> items) implements Data {}

        /**
         * Values to add to, and nodes to remove from, those a property has.
         *
         * @param added the values to add, or {@code null}
         * @param removed the ids to remove, looked up when the query is written, or {@code null}
         */
        record Change(List<Data> added, List<Supplier<String>> removed) implements Data {}

        /** No value: the property is cleared. */
        record Unset() implements Data {}
    }
}
