package cm.linked.query;

import cm.linked.wire.Json;

/** The answer to a query does not fit what was asked. */
public final class AnswerException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final String field;

    AnswerException(String field, String problem) {
        super((field == null ? "The answer does not fit the query: " : "The answer does not fit '" + field + "': ")
                + Json.printable(problem));
        this.field = field;
    }

    /** The field of the select that does not fit; {@code null} when it is the answer as a whole. */
    public String field() {
        return field;
    }
}
