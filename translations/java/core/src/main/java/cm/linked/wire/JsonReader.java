package cm.linked.wire;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Reads the answers of datasets. It gives a {@link Map}, a {@link List}, a {@link String}, a {@link Boolean}, {@code
 * null} or a {@link Number}: a {@link Long} or {@link BigInteger} for digits only, a {@link Double} when there is an
 * exponent, as only a double is written with one, and a {@link BigDecimal} otherwise and beyond a double.
 */
public final class JsonReader {

    /** More digits than any number needs, and few enough to be read fast. */
    private static final int LONGEST = 1000;

    private static final int DEEPEST = 250;

    private final String text;
    private int position;
    private int depth;

    private JsonReader(String text) {
        this.text = text;
    }

    /**
     * Reads one value.
     *
     * @throws LimitException when it goes beyond a limit
     * @throws IllegalArgumentException when the text is no JSON
     */
    public static Object read(String text) {
        JsonReader reader = new JsonReader(text);
        Object value = reader.value();
        reader.skipSpace();
        if (reader.position < text.length()) {
            throw reader.error("something after the value");
        }
        return value;
    }

    private Object value() {
        skipSpace();
        if (++depth > DEEPEST) {
            throw limit("values nested deeper than " + DEEPEST);
        }
        Object value =
                switch (peek()) {
                    case '{' -> object();
                    case '[' -> array();
                    case '"' -> string();
                    case 't' -> word("true", true);
                    case 'f' -> word("false", false);
                    case 'n' -> word("null", null);
                    default -> number();
                };
        depth--;
        return value;
    }

    private Map<String, Object> object() {
        Map<String, Object> entries = new LinkedHashMap<>();
        position++;
        if (take('}')) {
            return entries;
        }
        do {
            skipSpace();
            String key = string();
            expect(':');
            entries.put(key, value());
        } while (take(','));
        expect('}');
        return entries;
    }

    private List<Object> array() {
        List<Object> items = new ArrayList<>();
        position++;
        if (take(']')) {
            return items;
        }
        do {
            items.add(value());
        } while (take(','));
        expect(']');
        return items;
    }

    private String string() {
        if (peek() != '"') {
            throw error("expected a string");
        }
        StringBuilder out = new StringBuilder();
        for (position++; peek() != '"'; position++) {
            char c = peek();
            if (c < 0x20) {
                throw error("a control character in a string");
            }
            out.append(c == '\\' ? escape() : c);
        }
        position++;
        return out.toString();
    }

    private char escape() {
        position++;
        char c = peek();
        return switch (c) {
            case '"', '\\', '/' -> c;
            case 'b' -> '\b';
            case 'f' -> '\f';
            case 'n' -> '\n';
            case 'r' -> '\r';
            case 't' -> '\t';
            case 'u' -> {
                String digits = text.substring(position + 1, Math.min(position + 5, text.length()));
                if (!digits.matches("[0-9A-Fa-f]{4}")) {
                    throw error("\\u without four hexadecimal digits");
                }
                position += 4;
                yield (char) Integer.parseInt(digits, 16);
            }
            default -> throw error("an unknown escape");
        };
    }

    private Object word(String word, Object value) {
        if (!text.startsWith(word, position)) {
            throw error("unexpected text");
        }
        position += word.length();
        return value;
    }

    private Number number() {
        int start = position;
        while (position < text.length() && "+-.0123456789eE".indexOf(text.charAt(position)) >= 0) {
            position++;
        }
        String digits = text.substring(start, position);
        if (!digits.matches("-?(0|[1-9]\\d*)(\\.\\d+)?([eE][+-]?\\d+)?")) {
            position = start;
            throw error("unexpected text");
        }
        if (digits.length() > LONGEST) {
            throw limit("a number with more than " + LONGEST + " digits");
        } else if (digits.indexOf('e') >= 0 || digits.indexOf('E') >= 0) {
            double value = Double.parseDouble(digits);
            if (Double.isFinite(value)) {
                return value;
            }
            // Beyond a double: what it is read as says whether it fits.
            try {
                return new BigDecimal(digits);
            } catch (NumberFormatException e) {
                throw limit("a number that is too large");
            }
        } else if (digits.indexOf('.') >= 0) {
            return new BigDecimal(digits);
        }
        BigInteger whole = new BigInteger(digits);
        return whole.bitLength() < Long.SIZE ? (Number) whole.longValue() : whole;
    }

    private char peek() {
        if (position >= text.length()) {
            throw error("unexpected end");
        }
        return text.charAt(position);
    }

    private boolean take(char expected) {
        skipSpace();
        if (position < text.length() && text.charAt(position) == expected) {
            position++;
            return true;
        }
        return false;
    }

    private void expect(char expected) {
        if (!take(expected)) {
            throw error("expected '" + expected + "'");
        }
    }

    private void skipSpace() {
        while (position < text.length() && " \t\r\n".indexOf(text.charAt(position)) >= 0) {
            position++;
        }
    }

    private LimitException limit(String what) {
        return new LimitException("This JSON is not read: it has " + what + " at position " + position + ".");
    }

    /** The text may well be JSON, and goes beyond what this library reads. */
    public static final class LimitException extends IllegalArgumentException {

        private static final long serialVersionUID = 1L;

        private LimitException(String message) {
            super(message);
        }
    }

    private IllegalArgumentException error(String problem) {
        return new IllegalArgumentException("This is no JSON: " + problem + " at position " + position + ".");
    }
}
