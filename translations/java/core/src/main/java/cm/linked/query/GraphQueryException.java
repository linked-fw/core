package cm.linked.query;

/** A dataset refused a query on a graph. {@link #code()} says why, for code that goes on from there. */
public class GraphQueryException extends RuntimeException {

    /** The dataset does not support this kind of query. */
    public static final String UNSUPPORTED = "unsupported-query-kind";
    /** The graph has no record. */
    public static final String NOT_REGISTERED = "graph-not-registered";
    /** The name of a graph cannot be changed. */
    public static final String NAME_READ_ONLY = "graph-name-read-only";
    /** The graph to create is there already. */
    public static final String EXISTS = "graph-exists";
    /** The routing of the server does not allow this graph for the shape. */
    public static final String NOT_ROUTED = "graph-not-routed";

    private static final long serialVersionUID = 1L;

    private final String code;

    /** A refusal with one of the codes above. */
    public GraphQueryException(String code, String message) {
        super(message);
        this.code = code;
    }

    /** Why it was refused: one of the constants of this class. */
    public String code() {
        return code;
    }
}
