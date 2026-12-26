package cm.linked.fixtures.span;

import cm.linked.TypedLiteral;

/**
 * Whole numbers from one to another.
 *
 * @param from the first
 * @param to the last
 */
public record Span(int from, int to) implements TypedLiteral {

    /** The datatype. */
    public static final String DATATYPE = "https://example.org/field/span";

    /** Reads {@code "1..5"}. */
    public static Span parse(String text) {
        String[] ends = text.split("\\.\\.", -1);
        if (ends.length != 2) {
            throw new IllegalArgumentException("Not a span: " + text);
        }
        return new Span(Integer.parseInt(ends[0]), Integer.parseInt(ends[1]));
    }

    @Override
    public String text() {
        return from + ".." + to;
    }

    @Override
    public String datatype() {
        return DATATYPE;
    }
}
