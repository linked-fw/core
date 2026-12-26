package cm.linked.query;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;

/**
 * What a query on a graph is answered with.
 *
 * @param graph the name of the graph
 * @param changed whether anything was written
 * @param contentHash the hash of what is in the graph now, or {@code null}
 * @param modified when the graph was last written, or {@code null}
 */
public record GraphResult(String graph, boolean changed, String contentHash, Instant modified) {

    static GraphResult read(Object answer) {
        if (!(Answers.entry(answer, "graph") instanceof String graph)) {
            throw new AnswerException("graph", "the name of the graph is needed.");
        } else if (!(Answers.entry(answer, "changed") instanceof Boolean changed)) {
            throw new AnswerException("changed", "true or false is needed.");
        } else {
            return new GraphResult(graph, changed, text(answer, "contentHash"), instant(text(answer, "modified")));
        }
    }

    private static String text(Object answer, String key) {
        Object value = Answers.entry(answer, key);
        if (value != null && !(value instanceof String)) {
            throw new AnswerException(key, "a text is needed, not " + Answers.kind(value) + ".");
        }
        return (String) value;
    }

    private static Instant instant(String text) {
        try {
            return text == null ? null : OffsetDateTime.parse(text).toInstant();
        } catch (DateTimeParseException e) {
            throw new AnswerException("modified", "a date with a time is needed, not " + Answers.kind(text) + ".");
        }
    }
}
