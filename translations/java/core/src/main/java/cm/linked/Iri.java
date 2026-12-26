package cm.linked;

import java.util.regex.Pattern;

/** Checks on IRIs. */
public final class Iri {

    /** What {@code \\s} is in JavaScript, and what else would end an IRI early. */
    private static final String UNSAFE =
            "\\t-\\r \\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff<>\"{}|^`\\\\";

    private static final Pattern ABSOLUTE = Pattern.compile("[A-Za-z][A-Za-z0-9+.-]*:[^" + UNSAFE + "]*");
    private static final Pattern SAFE = Pattern.compile("[^" + UNSAFE + "]*");

    private static final Pattern KNOWN_SCHEME =
            Pattern.compile("(https?|urn|mailto|did|file|data):.*", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);

    private Iri() {}

    /**
     * Whether the text is an absolute IRI that is safe to write: a scheme, a colon, and no white space or any of {@code
     * < > " { } | ^ \ `}.
     */
    public static boolean isAbsolute(String text) {
        return ABSOLUTE.matcher(text).matches();
    }

    /** Whether the text has no white space or other character that would end an IRI early. */
    public static boolean isSafe(String text) {
        return SAFE.matcher(text).matches();
    }

    /**
     * Whether a string is meant as a full IRI rather than as a prefixed name: it has {@code ://} in it, or starts with
     * a scheme that is written without slashes, such as {@code urn:}.
     */
    public static boolean looksFull(String text) {
        return text.contains("://") || KNOWN_SCHEME.matcher(text).matches();
    }
}
