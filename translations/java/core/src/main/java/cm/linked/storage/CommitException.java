package cm.linked.storage;

/**
 * A transaction was committed in a part of its datasets, or nobody knows whether it was committed. The message names the
 * datasets, and {@link Transaction#state} says which of the two it is. A dataset that refuses while nothing else was
 * committed throws its own exception.
 */
public final class CommitException extends IllegalStateException implements WriteFailure {

    private static final long serialVersionUID = 1L;

    private final boolean mayHaveBeenDone;

    CommitException(String message, Throwable cause, boolean mayHaveBeenDone) {
        super(message, cause);
        this.mayHaveBeenDone = mayHaveBeenDone;
    }

    /** {@inheritDoc} It is about the dataset that did not commit. */
    @Override
    public boolean mayHaveBeenDone() {
        return mayHaveBeenDone;
    }
}
