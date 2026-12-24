package cm.linked.query;

/**
 * A query names a context that has no value now, so it was not sent. A read then gives nothing, as it is not ready; a
 * write, and a count or a question with the context in its condition, fail with this. A transaction stays open.
 */
public final class UnresolvedContextException extends IllegalStateException {

    private static final long serialVersionUID = 1L;

    private final String context;

    /** For a dataset that fills in contexts by itself. */
    public UnresolvedContextException(String context) {
        super("The query context \"" + context + "\" has no value now, so the query was not sent. Give it one with "
                + "withValue(…).");
        this.context = context;
    }

    /** The name of the context. */
    public String context() {
        return context;
    }
}
