package cm.linked.storage;

/**
 * A data server did not answer a query. The message says which server and what it said; it never has the token.
 *
 * <p>{@link RemoteDatasetUnreachableException} and {@link RemoteDatasetUnauthorizedException} are the two cases that an
 * application usually treats in another way.
 */
public class RemoteDatasetException extends RuntimeException implements WriteFailure {

    private static final long serialVersionUID = 1L;

    private final String url;
    private final int status;
    private final String code;
    private final String detail;
    private final boolean mayHaveBeenDone;

    RemoteDatasetException(
            String message, String url, int status, String code, String detail, boolean mayHaveBeenDone) {
        super(message);
        this.url = url;
        this.status = status;
        this.code = code;
        this.detail = detail;
        this.mayHaveBeenDone = mayHaveBeenDone;
    }

    /**
     * {@inheritDoc}
     *
     * <p>The request was sent then, and no answer of the server itself came back. It is false for a read, for a write in a
     * transaction, which needs a commit to stay, and when nobody took the connection.
     */
    @Override
    public boolean mayHaveBeenDone() {
        return mayHaveBeenDone;
    }

    /** The url of the data server. */
    public String url() {
        return url;
    }

    /** The status of the answer; 0 when there was none. */
    public int status() {
        return status;
    }

    /** What the server calls the problem, such as {@code transaction-unknown}; {@code null} when it did not say. */
    public String code() {
        return code;
    }

    /** The server's own words for the problem, without the url; {@code null} when it had none. */
    public String detail() {
        return detail;
    }
}
