package cm.linked.storage;

/**
 * A transaction was used after its end, or its end is not what the caller would take it for. The cause is the failure that
 * ended it, if there was one.
 */
public final class TransactionEndedException extends IllegalStateException implements WriteFailure {

    private static final long serialVersionUID = 1L;

    private final boolean mayHaveBeenDone;

    TransactionEndedException(String message, Throwable cause, boolean mayHaveBeenDone) {
        super(message, cause);
        this.mayHaveBeenDone = mayHaveBeenDone;
    }

    /**
     * {@inheritDoc} It is about the transaction: whether its commit, or a write in a dataset without transactions, had an
     * unknown outcome. For a query or a commit that came after its end it is false, as that was not sent.
     */
    @Override
    public boolean mayHaveBeenDone() {
        return mayHaveBeenDone;
    }
}
