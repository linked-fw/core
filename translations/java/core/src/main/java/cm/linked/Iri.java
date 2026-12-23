package cm.linked;

import java.util.regex.Pattern;

/** Checks on IRIs. */
public final class Iri {

    private static final Pattern ABSOLUTE = Pattern.compile("[A-Za-z][A-Za-z0-9+.-]*:[^\\s<>\"{}|^`\\\\]*");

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

    /**
     * Whether a string is meant as a full IRI rather than as a prefixed name: it has {@code ://} in it, or starts with
     * a scheme that is written without slashes, such as {@code urn:}.
     */
    public static boolean looksFull(String text) {
        return text.contains("://") || KNOWN_SCHEME.matcher(text).matches();
    }
}
