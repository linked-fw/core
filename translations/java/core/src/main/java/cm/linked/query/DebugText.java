package cm.linked.query;

/**
 * What {@code toString()} gives for paths, expressions and contexts. It carries a mark, so that {@code p.name.eq("Dr. " +
 * p.hobby)} is refused instead of comparing with that text.
 */
final class DebugText {

    /** A character that Unicode keeps out of texts. */
    private static final char MARK = '\uFFFE';

    private DebugText() {}

    static String of(Object item, String detail) {
        return MARK + item.getClass().getSimpleName() + "(" + detail + ")" + MARK;
    }

    /** The text, if it is meant as a value. */
    static String checked(String value) {
        if (value.indexOf(MARK) >= 0) {
            throw new IllegalArgumentException("A path or expression was joined into the text \""
                    + value.replace(String.valueOf(MARK), "") + "\". Compute the text in the query: concat(\"Dr. \", "
                    + "p.name).");
        }
        return value;
    }
}
