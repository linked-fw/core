package cm.linked.shape;

import java.util.regex.Pattern;
import java.util.regex.PatternSyntaxException;

/**
 * Compiles the regular expressions of property shapes. They are JavaScript ones, as every other reader of the shapes
 * takes them to be, and a few signs mean something else in Java.
 */
final class JsPattern {

    private static final String SPACES =
            "\\t-\\r \\x{a0}\\x{1680}\\x{2000}-\\x{200a}\\x{2028}\\x{2029}\\x{202f}\\x{205f}\\x{3000}\\x{feff}";

    private JsPattern() {}

    /**
     * Compiles an expression.
     *
     * @throws IllegalArgumentException when it cannot be read
     */
    static Pattern compile(String source, String flags) {
        int options = 0;
        for (char flag : flags.toCharArray()) {
            switch (flag) {
                case 'i' -> options |= Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE;
                case 'm' -> options |= Pattern.MULTILINE;
                case 's' -> options |= Pattern.DOTALL;
                case 'u' -> {}
                default -> throw new IllegalArgumentException(
                        "Unsupported pattern flag '" + flag + "'; use any of i, m, s and u.");
            }
        }
        try {
            return Pattern.compile(translate(source, flags.indexOf('m') >= 0), options);
        } catch (PatternSyntaxException e) {
            throw new IllegalArgumentException(
                    "Invalid pattern \"" + source + "\": " + e.getDescription() + " near position " + e.getIndex()
                            + ".",
                    e);
        }
    }

    private static String translate(String source, boolean multiline) {
        StringBuilder out = new StringBuilder();
        boolean inClass = false;
        for (int i = 0; i < source.length(); i++) {
            char c = source.charAt(i);
            if (c == '\\' && i + 1 < source.length()) {
                char next = source.charAt(++i);
                if (next == 's' && inClass) {
                    out.append(SPACES);
                } else if (next == 's' || next == 'S') {
                    out.append(next == 's' ? "[" : "[^").append(SPACES).append(']');
                } else if (next == 'u' && source.startsWith("{", i + 1)) {
                    out.append("\\x");
                } else {
                    out.append(c).append(next);
                }
            } else if (inClass) {
                inClass = c != ']';
                // Java reads "[" in a class as the start of another and "&&" as an intersection.
                out.append(c == '[' || c == '&' ? "\\" : "").append(c);
            } else if (c == '[') {
                inClass = true;
                out.append(c);
            } else if (c == '$' && !multiline) {
                // In Java, "$" also matches before a line break at the end.
                out.append("\\z");
            } else {
                out.append(c);
            }
        }
        return out.toString();
    }
}
