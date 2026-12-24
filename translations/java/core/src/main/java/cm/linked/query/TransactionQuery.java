package cm.linked.query;

import cm.linked.wire.DebugText;
import java.util.function.UnaryOperator;

/**
 * A query inside a transaction, made with the {@code inTransaction} of any other. It is finished: whatever else the query
 * needs comes first.
 */
public final class TransactionQuery implements Query {

    private final String id;
    private final UnaryOperator<String> jsonFor;

    TransactionQuery(String id, UnaryOperator<String> jsonFor) {
        if (id == null || id.isEmpty()) {
            throw new IllegalArgumentException("A transaction id must not be empty.");
        }
        this.id = DebugText.fixed(id, "The id of a transaction");
        this.jsonFor = jsonFor;
    }

    /**
     * The same query, for code that does not know it is in the transaction already.
     *
     * @throws IllegalStateException when it is in another one
     */
    public TransactionQuery inTransaction(String other) {
        if (!id.equals(other)) {
            throw new IllegalStateException(
                    "This query already runs in transaction \"" + id + "\"; it cannot run in \"" + other + "\" too.");
        }
        return this;
    }

    @Override
    public String toJson() {
        return jsonFor.apply(id);
    }

    @Override
    public String toString() {
        return toJson();
    }
}
