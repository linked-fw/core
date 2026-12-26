package cm.linked.wire;

/**
 * What {@code toString()} gives for paths, expressions, contexts, shapes and descriptions. It carries a mark, so that
 * {@code p.name.eq("Dr. " + p.hobby)} is refused instead of comparing with that text.
 */
public final class DebugText {

    /** A character that Unicode keeps out of texts. */
    private static final char MARK = '\uFFFE';

    private DebugText() {}

    /** The text for an item. */
    public static String of(Object item, String detail) {
        return MARK + item.getClass().getSimpleName() + "(" + detail + ")" + MARK;
    }

    /**
     * The text, if it is meant as a value.
     *
     * @throws IllegalArgumentException when an item was joined into it
     */
    public static String value(String text) {
        if (isMarked(text)) {
            throw new IllegalArgumentException("A path or expression was joined into the text \"" + plain(text)
                    + "\". Compute the text in the query: concat(\"Dr. \", p.name).");
        }
        return text;
    }

    /**
     * The text, if it is meant as a name or an id.
     *
     * @throws IllegalArgumentException when an item was joined into it
     */
    public static String fixed(String text, String what) {
        if (isMarked(text)) {
            throw new IllegalArgumentException(what + " cannot hold a path, an expression, a context or a shape, as \""
                    + plain(text) + "\" does: it is fixed when the query is made. For the IRI of a shape, use "
                    + "SHAPE.definition().id().");
        }
        return text;
    }

    private static boolean isMarked(String text) {
        return text != null && text.indexOf(MARK) >= 0;
    }

    private static String plain(String text) {
        return text.replace(String.valueOf(MARK), "");
    }
}
