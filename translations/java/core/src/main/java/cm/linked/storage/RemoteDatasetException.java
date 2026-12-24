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
    private final String detail;
    private final boolean sent;

    RemoteDatasetException(String message, String url, int status, String code) {
        this(message, url, status, code, null, true);
    }

    RemoteDatasetException(String message, String url, int status, String code, String detail, boolean sent) {
        super(message);
        this.url = url;
        this.status = status;
        this.code = code;
        this.detail = detail;
        this.sent = sent;
    }

    /**
     * Whether what was asked may have been done all the same: the request was sent, and no answer of the server itself
     * came back. Read a write back before you repeat it. It is false when nobody took the connection, as nothing was sent
     * then.
     */
    public boolean mayHaveBeenDone() {
        return sent && (status == 0 || (status >= 200 && status < 300) || isUnknown(status, detail != null));
    }

    /**
     * Whether an answer that is no success leaves open what was done: something in front of the server got no answer in
     * time, or gave an error that is not worded as the server does it.
     */
    static boolean isUnknown(int status, boolean ofTheServer) {
        return status == 408 || status == 502 || status == 504 || status == 524 || (status >= 500 && !ofTheServer);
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
