package cm.linked.wire;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Writes JSON as {@code JSON.stringify} does, byte for byte: no spaces, keys in the order of the map except
 * that array indexes go first, numbers as
 * ECMAScript prints them, and no escape that is not needed.
 */
public final class Json {

    private Json() {}

    /**
     * The JSON of a value.
     *
     * @param value a {@link Map} with string keys, a {@link List}, a {@link String}, a {@link Number}, a {@link
     *     Boolean} or {@code null}
     */
    public static String write(Object value) {
        StringBuilder out = new StringBuilder();
        append(out, value);
        return out.toString();
    }

    private static void append(StringBuilder out, Object value) {
        if (value instanceof Map<?, ?> map) {
            appendObject(out, map);
        } else if (value instanceof List<?> list) {
            out.append('[');
            String separator = "";
            for (Object item : list) {
                out.append(separator);
                append(out, item);
                separator = ",";
            }
            out.append(']');
        } else if (value instanceof String text) {
            appendString(out, text);
        } else if (value instanceof Number number) {
            out.append(number(toDouble(number)));
        } else if (value instanceof Boolean || value == null) {
            out.append(value);
        } else {
            throw new IllegalArgumentException(
                    "Cannot write a " + value.getClass().getName() + " as JSON.");
        }
    }

    /** An object. One in the last place of another is written in the same loop, so that a chain can have any length. */
    private static void appendObject(StringBuilder out, Map<?, ?> first) {
        int open = 0;
        Map<?, ?> next = first;
        while (next != null) {
            List<? extends Map.Entry<?, ?>> entries = inOrder(next);
            next = null;
            open++;
            out.append('{');
            for (int i = 0; i < entries.size(); i++) {
                Map.Entry<?, ?> entry = entries.get(i);
                out.append(i == 0 ? "" : ",");
                appendString(out, (String) entry.getKey());
                out.append(':');
                if (i == entries.size() - 1 && entry.getValue() instanceof Map<?, ?> last) {
                    next = last;
                } else {
                    append(out, entry.getValue());
                }
            }
        }
        out.append("}".repeat(open));
    }

    /** The entries as a JavaScript object has them: names that are array indexes first, ascending, then the rest. */
    private static List<? extends Map.Entry<?, ?>> inOrder(Map<?, ?> map) {
        return map.entrySet().stream()
                .sorted(Comparator.comparingLong(entry -> indexOf((String) entry.getKey())))
                .toList();
    }

    /** The array index a name is to JavaScript, such as 12 for {@code "12"}; the greatest long for any other name. */
    public static long indexOf(String name) {
        if (name == null || name.isEmpty() || name.length() > 10 || (name.length() > 1 && name.charAt(0) == '0')) {
            return Long.MAX_VALUE;
        }
        for (int i = 0; i < name.length(); i++) {
            if (name.charAt(i) < '0' || name.charAt(i) > '9') {
                return Long.MAX_VALUE;
            }
        }
        long index = Long.parseLong(name);
        return index < 4294967295L ? index : Long.MAX_VALUE;
    }

    private static void appendString(StringBuilder out, String text) {
        out.append('"');
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\b' -> out.append("\\b");
                case '\t' -> out.append("\\t");
                case '\n' -> out.append("\\n");
                case '\f' -> out.append("\\f");
                case '\r' -> out.append("\\r");
                default -> {
                    if (Character.isHighSurrogate(c)
                            && i + 1 < text.length()
                            && Character.isLowSurrogate(text.charAt(i + 1))) {
                        out.append(c).append(text.charAt(++i));
                    } else if (c < 0x20 || Character.isSurrogate(c)) {
                        out.append(String.format(Locale.ROOT, "\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        out.append('"');
    }

    /**
     * The double that stands for a number in JSON.
     *
     * @throws IllegalArgumentException when the number is not finite, or has digits a double cannot hold
     */
    public static double toDouble(Number number) {
        double value = nearest(number);
        if (Double.isNaN(value) || Double.isInfinite(value)) {
            throw new IllegalArgumentException(number + " is not a number that can be written.");
        }
        BigDecimal exact = number instanceof BigDecimal decimal
                ? decimal
                : number instanceof BigInteger integer
                        ? new BigDecimal(integer)
                        : number instanceof Long ? BigDecimal.valueOf(number.longValue()) : null;
        if (exact != null && exact.compareTo(new BigDecimal(number(value))) != 0) {
            throw new IllegalArgumentException(
                    number + " has more digits than a double holds; it would be written as " + number(value) + ".");
        }
        return value;
    }

    /** The double nearest to a number. A {@link Float} counts as the decimal it is shown as: 0.1f is 0.1. */
    public static double nearest(Number number) {
        return number instanceof Float ? Double.parseDouble(number.toString()) : number.doubleValue();
    }

    /** A finite double as ECMAScript prints it. */
    static String number(double value) {
        if (value == 0) {
            return "0";
        }
        if (value == Math.rint(value) && Math.abs(value) < 1e15) {
            return Long.toString((long) value);
        }
        BigDecimal shortest = shortest(Math.abs(value)).stripTrailingZeros();
        String digits = shortest.unscaledValue().toString();
        int exponent = digits.length() - shortest.scale() - 1;
        StringBuilder out = new StringBuilder(value < 0 ? "-" : "");
        if (exponent > -7 && exponent < 21) {
            out.append(shortest.toPlainString());
        } else {
            out.append(digits.charAt(0));
            if (digits.length() > 1) {
                out.append('.').append(digits, 1, digits.length());
            }
            out.append('e').append(exponent < 0 ? "-" : "+").append(Math.abs(exponent));
        }
        return out.toString();
    }

    /**
     * The shortest decimal that reads back as the same double, and the nearest of them. {@link Double#toString} gives
     * it only since Java 19.
     */
    private static BigDecimal shortest(double value) {
        BigDecimal exact = new BigDecimal(value);
        for (int precision = 1; precision < 17; precision++) {
            for (RoundingMode mode : List.of(RoundingMode.HALF_EVEN, RoundingMode.UP, RoundingMode.DOWN)) {
                BigDecimal rounded = exact.round(new MathContext(precision, mode));
                if (rounded.doubleValue() == value) {
                    return rounded;
                }
            }
        }
        return exact.round(new MathContext(17, RoundingMode.HALF_EVEN));
    }

    /** A text from elsewhere, for a message: what steers a terminal or starts a new line in a log is a space. */
    public static String printable(String text) {
        return text.replaceAll("[\\p{Cc}\\p{Cf}\\u2028\\u2029]+", " ");
    }
}
