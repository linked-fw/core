package cm.linked.shape;

import java.util.ArrayList;
import java.util.BitSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.regex.PatternSyntaxException;
import java.util.stream.Collectors;

/**
 * A regular expression of a property shape. It is a JavaScript one, as every other reader of the shape takes it to be,
 * and matches what it matches there.
 *
 * <p>The expression is rewritten with the parts that mean the same in Java: every class of characters becomes a list of
 * ranges. Two things have no counterpart and are done to the text instead. Without the flag {@code u}, JavaScript reads
 * a character outside the basic plane as two halves; Java never does, so a half is replaced by a private character. With
 * the flag {@code i}, both sides are brought to one case the way JavaScript does it.
 *
 * <p>Refused when the shape is declared: a lookbehind that repeats a group without end, and Unicode properties that Java
 * does not know. Different: a reference to a group that took no part matches nothing instead of the empty text, a
 * lookbehind with the flag {@code u} does not see characters outside the basic plane, and case is ignored only for the
 * letters this version of Java knows.
 *
 * <p>A shape can come from data, so an expression has a greatest length, depth and number of repetitions, and a text is
 * refused when it takes too long to compare.
 */
final class JsPattern {

    private static final int HALVES = 0xF0000;
    private static final int LONGEST = 5_000;
    private static final int DEEPEST = 100;
    private static final long MOST_REPETITIONS = 1_000_000;

    /** How many characters the classes of an expression may have together, and how long it may be for Java. */
    private static final int MOST_CHARACTERS = 20_000_000;

    private static final int LONGEST_FOR_JAVA = 1_000_000;

    /** How often a comparison may look at a character: well within a second. */
    private static final long MOST_LOOKS = 50_000_000;

    private static final String LINE_ENDS = "\\n\\r\\x{2028}\\x{2029}";

    private final Pattern pattern;
    private final boolean unicode;
    private final boolean ignoreCase;

    private JsPattern(Pattern pattern, boolean unicode, boolean ignoreCase) {
        this.pattern = pattern;
        this.unicode = unicode;
        this.ignoreCase = ignoreCase;
    }

    /** The flags in the order JavaScript gives them, each once; {@code null} without any. */
    static String normalizedFlags(String flags) {
        String sorted =
                flags.chars().sorted().distinct().mapToObj(Character::toString).collect(Collectors.joining());
        return sorted.isEmpty() ? null : sorted;
    }

    /**
     * Compiles an expression.
     *
     * @throws IllegalArgumentException when it cannot be read
     */
    static JsPattern compile(String source, String flags) {
        for (char flag : flags.toCharArray()) {
            if ("dgimsu".indexOf(flag) < 0) {
                throw new IllegalArgumentException("Unsupported pattern flag '" + flag
                        + "'; use any of i, m, s and u. The flags d and g make no difference here.");
            }
        }
        if (source.length() > LONGEST) {
            throw new IllegalArgumentException(
                    "A pattern has at most " + LONGEST + " characters; this one has " + source.length() + ".");
        }
        try {
            Reader reader = new Reader(source, flags);
            return new JsPattern(Pattern.compile(reader.read()), reader.unicode, reader.ignoreCase);
        } catch (PatternSyntaxException e) {
            throw new IllegalArgumentException("Invalid pattern \"" + source + "\": " + e.getDescription() + ".", e);
        } catch (StackOverflowError e) {
            throw new IllegalArgumentException("Invalid pattern \"" + source + "\": it is nested too deep.");
        }
    }

    /**
     * The expression as {@code RegExp.source} gives it in JavaScript: {@code /} outside a class and line ends are
     * escaped. An expression in this form stays as it is.
     */
    static String normalized(String source) {
        if (source.isEmpty()) {
            return "(?:)";
        }
        StringBuilder text = new StringBuilder();
        boolean inClass = false;
        for (int i = 0; i < source.length(); i++) {
            char c = source.charAt(i);
            if (c == '\\' && i + 1 < source.length()) {
                c = source.charAt(++i);
                String lineEnd = lineEnd(c);
                text.append(lineEnd == null ? "\\" + c : lineEnd);
                continue;
            }
            inClass = c == '[' || inClass && c != ']';
            String lineEnd = lineEnd(c);
            text.append(lineEnd != null ? lineEnd : c == '/' && !inClass ? "\\/" : String.valueOf(c));
        }
        return text.toString();
    }

    private static String lineEnd(char c) {
        return switch (c) {
            case '\n' -> "\\n";
            case '\r' -> "\\r";
            case '\u2028' -> "\\u2028";
            case '\u2029' -> "\\u2029";
            default -> null;
        };
    }

    /**
     * Whether some part of the text matches.
     *
     * @throws IllegalArgumentException when that cannot be found out in a reasonable time
     */
    boolean isFoundIn(String text) {
        StringBuilder read = new StringBuilder(text.length());
        (unicode ? text.codePoints() : text.chars())
                .forEach(c -> read.appendCodePoint(stored(ignoreCase ? oneCase(c, unicode) : c, unicode)));
        try {
            return pattern.matcher(new Counted(read, new long[] {MOST_LOOKS + 100L * read.length()}))
                    .find();
        } catch (TooLong | StackOverflowError e) {
            throw new IllegalArgumentException("takes too long to compare with its pattern");
        }
    }

    /** A text that can be looked at so many times: some expressions try every way to divide it. */
    private record Counted(CharSequence text, long[] left) implements CharSequence {

        @Override
        public char charAt(int index) {
            if (--left[0] < 0) {
                throw new TooLong();
            }
            return text.charAt(index);
        }

        @Override
        public int length() {
            return text.length();
        }

        @Override
        public CharSequence subSequence(int start, int end) {
            return new Counted(text.subSequence(start, end), left);
        }

        @Override
        public String toString() {
            return text.toString();
        }
    }

    private static final class TooLong extends RuntimeException {
        private static final long serialVersionUID = 1L;

        private TooLong() {
            super(null, null, false, false);
        }
    }

    /** The character that stands for this one in the text that Java reads. */
    private static int stored(int c, boolean unicode) {
        return !unicode && isHalf(c) ? HALVES + c - Character.MIN_SURROGATE : c;
    }

    private static boolean isHalf(int c) {
        return c >= Character.MIN_SURROGATE && c <= Character.MAX_SURROGATE;
    }

    /** What ECMAScript calls Canonicalize: characters that differ in case only give the same. */
    private static int oneCase(int c, boolean unicode) {
        if (unicode) {
            // The dotted and the dotless i fold to themselves.
            return c == 0x130 || c == 0x131 ? c : Character.toLowerCase(Character.toUpperCase(c));
        }
        if (isHalf(c)) {
            return c;
        }
        String upper = Character.toString(c).toUpperCase(Locale.ROOT);
        return upper.length() != 1 || (c >= 128 && upper.charAt(0) < 128) ? c : upper.charAt(0);
    }

    /** Reads the expression once, from left to right. */
    private static final class Reader {

        private final String source;
        private final boolean ignoreCase;
        private final boolean multiline;
        private final boolean dotAll;
        private final boolean unicode;
        private final StringBuilder out = new StringBuilder();
        private final List<String> names = new ArrayList<>();
        private final Set<Integer> closed = new HashSet<>();
        private final List<Integer> open = new ArrayList<>();

        /** How often the open groups repeat what is in them, from the outer one; the first is the whole expression. */
        private final List<Long> repeated = new ArrayList<>(List.of(1L));

        /** The same for what was read last. */
        private long repeats = 1;

        private int characters;
        private boolean repeatable;
        private int groups;
        private int at;

        private Reader(String source, String flags) {
            this.source = source;
            this.ignoreCase = flags.indexOf('i') >= 0;
            this.multiline = flags.indexOf('m') >= 0;
            this.dotAll = flags.indexOf('s') >= 0;
            this.unicode = flags.indexOf('u') >= 0;
            findGroups();
        }

        private String read() {
            while (at < source.length()) {
                int start = at;
                int c = next();
                if (c != '{' && c != '}') {
                    repeats = 1;
                }
                if (out.length() > LONGEST_FOR_JAVA) {
                    throw problem("its classes of characters are too large");
                }
                switch (c) {
                    case '\\' -> escape();
                    case '[' -> characterClass();
                    case '.' -> out.append(dotAll ? "[\\x{0}-\\x{10ffff}]" : "[^" + LINE_ENDS + "]");
                    case '^' -> out.append(multiline ? "(?<![^" + LINE_ENDS + "])" : "\\A");
                    case '$' -> out.append(multiline ? "(?![^" + LINE_ENDS + "])" : "\\z");
                    case '(' -> group();
                    case ')' -> {
                        if (!open.isEmpty()) {
                            closed.add(open.remove(open.size() - 1));
                            repeats = repeated.remove(repeated.size() - 1);
                            repeats(repeats);
                        }
                        out.append(')');
                    }
                    case '|' -> out.append('|');
                    case '*', '+', '?' -> quantifier(Character.toString(c));
                    case '{' -> {
                        String bounds = bounds();
                        if (bounds != null) {
                            quantifier(bounds);
                        } else {
                            literalOutsideUnicode(c, start);
                        }
                    }
                    case '}', ']' -> literalOutsideUnicode(c, start);
                    default -> literal(c);
                }
                boolean boundary = c == '\\' && "bB".indexOf(source.charAt(start + 1)) >= 0;
                boolean quantifier = "*+?".indexOf(c) >= 0 || (c == '{' && at > start + 1);
                repeatable = !boundary && !quantifier && "(|^$".indexOf(c) < 0;
            }
            return out.toString();
        }

        private int next() {
            int c = unicode ? source.codePointAt(at) : source.charAt(at);
            at += Character.charCount(c);
            return c;
        }

        private boolean accept(String text) {
            boolean there = source.startsWith(text, at);
            at += there ? text.length() : 0;
            return there;
        }

        private PatternSyntaxException problem(String description) {
            return new PatternSyntaxException(description, source, at);
        }

        private void literalOutsideUnicode(int c, int start) {
            if (unicode) {
                throw new PatternSyntaxException(
                        "lone " + Character.toString(c) + ", which needs a \\ before it", source, start);
            }
            literal(c);
        }

        private void literal(int c) {
            out.append(hex(stored(ignoreCase ? oneCase(c, unicode) : c, unicode)));
        }

        private static String hex(int c) {
            return "\\x{" + Integer.toHexString(c) + "}";
        }

        /** The rest of {@code {2}}, {@code {2,}} or {@code {2,3}}, or null when it is none of these. */
        private String bounds() {
            int end = source.indexOf('}', at);
            String inside = end < 0 ? "" : source.substring(at, end);
            if (!inside.matches("[0-9]+(,[0-9]*)?")) {
                return null;
            }
            at = end + 1;
            String[] numbers = inside.split(",");
            String most = numbers[numbers.length - 1];
            repeats(repeats * (most.length() > 9 ? MOST_REPETITIONS + 1 : Math.max(1, Long.parseLong(most))));
            return "{" + inside + "}";
        }

        /** Groups that repeat groups can count without end, also where there is no text to look at. */
        private void repeats(long times) {
            if (times > MOST_REPETITIONS) {
                throw problem("more than " + MOST_REPETITIONS + " repetitions");
            }
            int around = repeated.size() - 1;
            repeated.set(around, Math.max(repeated.get(around), times));
        }

        private void quantifier(String text) {
            if (!repeatable) {
                throw problem("nothing to repeat");
            }
            out.append(text);
            if (accept("?")) {
                out.append('?');
            }
        }

        private void findGroups() {
            boolean inClass = false;
            for (int i = 0; i < source.length(); i++) {
                char c = source.charAt(i);
                if (c == '\\') {
                    i++;
                } else if (c == '[' || (c == ']' && inClass)) {
                    inClass = c == '[';
                } else if (c == '(' && !inClass) {
                    boolean named = source.startsWith("?<", i + 1)
                            && !source.startsWith("?<=", i + 1)
                            && !source.startsWith("?<!", i + 1);
                    if (named) {
                        int end = source.indexOf('>', i);
                        names.add(end < 0 ? "" : source.substring(i + 3, end));
                    } else if (!source.startsWith("?", i + 1)) {
                        names.add("");
                    }
                }
            }
        }

        private void group() {
            if (open.size() == DEEPEST) {
                throw problem("more than " + DEEPEST + " groups in each other");
            }
            repeated.add(1L);
            for (String kind : List.of("?:", "?=", "?!", "?<=", "?<!")) {
                if (accept(kind)) {
                    open.add(0);
                    out.append('(').append(kind);
                    return;
                }
            }
            groups++;
            open.add(groups);
            if (accept("?<")) {
                String name = names.get(groups - 1);
                if (name.isEmpty() || names.indexOf(name) != names.lastIndexOf(name)) {
                    throw problem("group name \"" + name + "\" is empty or used twice");
                }
                at += name.length() + 1;
            } else if (accept("?")) {
                throw problem("unknown kind of group");
            }
            out.append('(');
        }

        private void escape() {
            if (at >= source.length()) {
                throw problem("\\ at the end");
            }
            char c = source.charAt(at);
            BitSet set = classEscape();
            if (set != null) {
                append(set);
            } else if (c == 'b' || c == 'B') {
                at++;
                String word = "[" + (ignoreCase && unicode ? "a-z" : ignoreCase ? "A-Z" : "A-Za-z") + "0-9_]";
                out.append(
                        c == 'b'
                                ? "(?:(?<=" + word + ")(?!" + word + ")|(?<!" + word + ")(?=" + word + "))"
                                : "(?:(?<=" + word + ")(?=" + word + ")|(?<!" + word + ")(?!" + word + "))");
            } else if (c == 'k' && names.stream().anyMatch(name -> !name.isEmpty())) {
                int end = source.indexOf('>', at);
                int index = end < 0 || !source.startsWith("k<", at) ? -1 : names.indexOf(source.substring(at + 2, end));
                if (index < 0) {
                    throw problem("\\k without the name of a group");
                }
                at = end + 1;
                reference(index + 1);
            } else if (c >= '1' && c <= '9' && number() <= names.size()) {
                int index = number();
                at += Integer.toString(index).length();
                reference(index);
            } else {
                literal(characterEscape(false));
            }
        }

        private int number() {
            int end = at;
            while (end < source.length() && end < at + 9 && isDigit(source.charAt(end), 10)) {
                end++;
            }
            return Integer.parseInt(source.substring(at, end));
        }

        /** What a group found; nothing for a group that is not complete yet. */
        private void reference(int group) {
            out.append(closed.contains(group) ? "(?:\\" + group + ")" : "(?:)");
        }

        private static boolean isDigit(char c, int radix) {
            return c < 128 && Character.digit(c, radix) >= 0;
        }

        /** The character after a backslash, without those that mean something in one place only. */
        private int characterEscape(boolean inClass) {
            char c = source.charAt(at);
            switch (c) {
                case 't', 'n', 'v', 'f', 'r' -> {
                    at++;
                    return "\t\n\u000b\f\r".charAt("tnvfr".indexOf(c));
                }
                case 'c' -> {
                    char letter = at + 1 < source.length() ? source.charAt(at + 1) : ' ';
                    boolean known = (letter < 128 && Character.isLetter(letter))
                            || (inClass && !unicode && (letter == '_' || isDigit(letter, 10)));
                    if (known) {
                        at += 2;
                        return letter % 32;
                    } else if (unicode) {
                        throw problem("\\c without a letter");
                    }
                    return '\\';
                }
                case 'x', 'u' -> {
                    at++;
                    int code = hexEscape(c == 'x' ? 2 : 4);
                    if (code < 0 && unicode) {
                        throw problem("\\" + c + " without its digits");
                    }
                    return code < 0 ? c : code;
                }
                default -> {}
            }
            if (isDigit(c, 10)) {
                boolean zero = c == '0' && (at + 1 == source.length() || !isDigit(source.charAt(at + 1), 10));
                if (unicode && !zero) {
                    throw problem("\\" + c + " names no group");
                }
                return isDigit(c, 8) ? octal() : next();
            }
            if (unicode && "^$\\.*+?()[]{}|/".indexOf(c) < 0 && !(inClass && c == '-')) {
                throw problem("\\" + c + " means nothing");
            }
            return next();
        }

        private int octal() {
            int code = 0;
            for (int i = 0; i < 3 && at < source.length() && isDigit(source.charAt(at), 8); i++) {
                int longer = code * 8 + source.charAt(at) - '0';
                if (longer > 0xff) {
                    break;
                }
                code = longer;
                at++;
            }
            return code;
        }

        private int hexEscape(int digits) {
            if (unicode && digits == 4 && accept("{")) {
                int end = source.indexOf('}', at);
                String code = end < 0 ? "" : source.substring(at, end);
                if (!code.matches("0*[0-9a-fA-F]{1,6}") || Integer.parseInt(code, 16) > Character.MAX_CODE_POINT) {
                    throw problem("\\u{…} needs a code point");
                }
                at = end + 1;
                return Integer.parseInt(code, 16);
            }
            int code = digits(digits);
            if (unicode && digits == 4 && code >= 0 && Character.isHighSurrogate((char) code)) {
                int before = at;
                int low = accept("\\u") ? digits(4) : -1;
                if (low >= 0 && Character.isLowSurrogate((char) low)) {
                    return Character.toCodePoint((char) code, (char) low);
                }
                at = before;
            }
            return code;
        }

        private int digits(int count) {
            if (at + count > source.length()
                    || !source.substring(at, at + count).chars().allMatch(c -> isDigit((char) c, 16))) {
                return -1;
            }
            at += count;
            return Integer.parseInt(source.substring(at - count, at), 16);
        }

        /** The characters of an escape such as {@code \d}, or null when it is none of these. */
        private BitSet classEscape() {
            char c = source.charAt(at);
            BitSet set = new BitSet();
            switch (Character.toLowerCase(c)) {
                case 'd' -> set.set('0', '9' + 1);
                case 'w' -> {
                    set.set('0', '9' + 1);
                    set.set('A', 'Z' + 1);
                    set.set('a', 'z' + 1);
                    set.set('_');
                    if (unicode && ignoreCase) {
                        set.set(0x17f);
                        set.set(0x212a);
                    }
                }
                case 's' -> "\t\n\u000b\f\r \u00a0\u1680\u2028\u2029\u202f\u205f\u3000\ufeff\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a"
                        .chars()
                        .forEach(set::set);
                case 'p' -> {
                    if (!unicode) {
                        return null;
                    }
                    at++;
                    set = property();
                    at--;
                }
                default -> {
                    return null;
                }
            }
            at++;
            if (Character.isUpperCase(c)) {
                set.flip(0, last() + 1);
            }
            return set;
        }

        private void spend(int looked) {
            characters += looked;
            if (characters > MOST_CHARACTERS) {
                throw problem("its classes of characters are too large");
            }
        }

        private int last() {
            return unicode ? Character.MAX_CODE_POINT : Character.MAX_VALUE;
        }

        private BitSet property() {
            int end = source.indexOf('}', at);
            if (end < 0 || !accept("{")) {
                throw problem("\\p without {…}");
            }
            String name = source.substring(at, end);
            at = end + 1;
            for (String known : List.of("\\p{" + name + "}", "\\p{Is" + name + "}")) {
                try {
                    Pattern one = Pattern.compile(known);
                    spend(Character.MAX_CODE_POINT);
                    BitSet set = new BitSet();
                    for (int c = 0; c <= Character.MAX_CODE_POINT; c++) {
                        if (one.matcher(Character.toString(c)).matches()) {
                            set.set(c);
                        }
                    }
                    return set;
                } catch (PatternSyntaxException e) {
                    // Java has another name for it, or none.
                }
            }
            throw problem("\\p{" + name + "} is not known to Java");
        }

        private void characterClass() {
            boolean negated = accept("^");
            BitSet all = new BitSet();
            while (!accept("]")) {
                BitSet first = member();
                if (source.startsWith("-", at) && !source.startsWith("-]", at)) {
                    at++;
                    BitSet second = member();
                    boolean range = first.cardinality() == 1 && second.cardinality() == 1;
                    if (range && first.length() > second.length()) {
                        throw problem("range of characters out of order");
                    } else if (range) {
                        first.set(first.length() - 1, second.length());
                    } else if (unicode) {
                        throw problem("range from or to a class of characters");
                    } else {
                        first.set('-');
                        first.or(second);
                    }
                }
                all.or(first);
            }
            BitSet matched = all;
            if (ignoreCase) {
                spend(all.cardinality());
                matched = new BitSet();
                for (int c = all.nextSetBit(0); c >= 0; c = all.nextSetBit(c + 1)) {
                    matched.set(oneCase(c, unicode));
                }
            }
            if (negated) {
                matched.flip(0, last() + 1);
            }
            write(matched);
        }

        private BitSet member() {
            if (at >= source.length()) {
                throw problem("[ without ]");
            }
            int c = next();
            if (c == '\\') {
                if (at >= source.length()) {
                    throw problem("\\ at the end");
                }
                BitSet set = classEscape();
                if (set != null) {
                    return set;
                }
                if (source.charAt(at) == 'b') {
                    at++;
                    c = '\b';
                } else {
                    c = characterEscape(true);
                }
            }
            BitSet one = new BitSet();
            one.set(c);
            return one;
        }

        private void append(BitSet set) {
            if (!ignoreCase) {
                write(set);
                return;
            }
            spend(set.cardinality());
            BitSet matched = new BitSet();
            set.stream().forEach(c -> matched.set(oneCase(c, unicode)));
            write(matched);
        }

        private void write(BitSet set) {
            if (set.isEmpty()) {
                out.append("(?!)");
                return;
            }
            out.append('[');
            for (int from = set.nextSetBit(0); from >= 0; ) {
                int to = set.nextClearBit(from) - 1;
                if (unicode) {
                    range(from, to);
                } else {
                    // The halves are stored elsewhere, so a range over them falls apart in three.
                    range(from, Math.min(to, Character.MIN_SURROGATE - 1));
                    int firstHalf = Math.max(from, Character.MIN_SURROGATE);
                    int lastHalf = Math.min(to, Character.MAX_SURROGATE);
                    if (firstHalf <= lastHalf) {
                        range(stored(firstHalf, false), stored(lastHalf, false));
                    }
                    range(Math.max(from, Character.MAX_SURROGATE + 1), to);
                }
                from = set.nextSetBit(to + 1);
            }
            out.append(']');
        }

        private void range(int from, int to) {
            if (from <= to) {
                out.append(hex(from)).append('-').append(hex(to));
            }
        }
    }
}
