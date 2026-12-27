package cm.linked.query;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Data does not fit its shape. The message names everything that is wrong, one problem per line. A write throws it when it
 * is executed or written as JSON.
 */
public final class InvalidDataException extends IllegalArgumentException {

    private static final long serialVersionUID = 1L;

    private final transient List<Problem> problems;

    InvalidDataException(List<Problem> problems) {
        super(problems.stream().map(Problem::message).collect(Collectors.joining("\n")));
        this.problems = List.copyOf(problems);
    }

    /** What is wrong; empty after the exception was serialized. */
    public List<Problem> problems() {
        return problems == null ? List.of() : problems;
    }

    /**
     * One thing that is wrong.
     *
     * @param property the property by label, with those it is nested in: {@code sections.heading}
     * @param message what is wrong with it
     */
    public record Problem(String property, String message) {}
}
