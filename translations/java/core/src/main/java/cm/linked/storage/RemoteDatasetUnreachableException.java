package cm.linked.storage;

/**
 * There is no data server at the url, or it did not answer. Nothing was sent again; {@link #mayHaveBeenDone} says whether
 * a write may have been done.
 */
public final class RemoteDatasetUnreachableException extends RemoteDatasetException {

    private static final long serialVersionUID = 1L;

    RemoteDatasetUnreachableException(
            String message, String url, int status, String code, String detail, boolean mayHaveBeenDone) {
        super(message, url, status, code, detail, mayHaveBeenDone);
    }
}
