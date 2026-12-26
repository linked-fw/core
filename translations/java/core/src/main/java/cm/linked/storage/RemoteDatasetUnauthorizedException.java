package cm.linked.storage;

/** The data server refused the token, or what the token may do does not include this query. */
public final class RemoteDatasetUnauthorizedException extends RemoteDatasetException {

    private static final long serialVersionUID = 1L;

    RemoteDatasetUnauthorizedException(String message, String url, int status, String code, String detail) {
        super(message, url, status, code, detail, false);
    }
}
