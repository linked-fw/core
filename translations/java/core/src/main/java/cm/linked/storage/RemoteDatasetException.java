package cm.linked.storage;

/**
 * A data server did not answer a query. The message says which server and what it said; it never has the token.
 *
 * <p>{@link RemoteDatasetUnreachableException} and {@link RemoteDatasetUnauthorizedException} are the two cases that an
 * application usually treats in another way.
 */
public class RemoteDatasetException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final String url;
    private final int status;
    private final String code;

    RemoteDatasetException(String message, String url, int status, String code) {
        super(message);
        this.url = url;
        this.status = status;
        this.code = code;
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
}
