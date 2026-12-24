package cm.linked.storage;

/** A transaction was used after its end. The cause is the failure that ended it, if there was one. */
public final class TransactionEndedException extends IllegalStateException {

    private static final long serialVersionUID = 1L;

    TransactionEndedException(String message, Throwable cause) {
        super(message, cause);
    }
}
