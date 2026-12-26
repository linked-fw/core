package cm.linked.wire;

import java.util.List;

/**
 * A select whose rows are grouped.
 *
 * @param select the select
 * @param keys the names of the fields to group by
 * @param having the condition on a group, or {@code null}
 * @param sort the fields to sort the groups by
 * @param transactionId the transaction, or {@code null}
 */
public record GroupModel(
        SelectModel select, List<String> keys, Term having, List<GroupSort> sort, String transactionId) {

    /** The same query in a transaction. */
    public GroupModel withTransactionId(String id) {
        return new GroupModel(select, keys, having, sort, id);
    }

    /**
     * One field to sort groups by.
     *
     * @param field the name of the field
     * @param direction {@code ASC} or {@code DESC}
     */
    public record GroupSort(String field, String direction) {}
}
