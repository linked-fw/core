package cm.linked.query;

import cm.linked.wire.Term;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

/** An expression whose value is a string. */
public class StringExpression extends ComparableExpression<String, StringExpression, StringExpression> {

    StringExpression(Term term) {
        super(term);
    }

    StringExpression(Route route) {
        super(route);
    }

    @Override
    final StringExpression wrap(Term computed) {
        return new StringExpression(computed);
    }

    /** The string followed by these: strings, numbers, booleans, dates and expressions. */
    public final StringExpression concat(Object... more) {
        return wrap(call("CONCAT", Stream.of(more).map(Terms::of).toList()));
    }

    /** Whether this text occurs in the string. */
    public final BooleanExpression contains(String text) {
        return new BooleanExpression(call("CONTAINS", Terms.of(text)));
    }

    /** Whether the value of another expression occurs in the string. */
    public final BooleanExpression contains(StringExpression text) {
        return new BooleanExpression(call("CONTAINS", text.term()));
    }

    /** Whether the string starts with this text. */
    public final BooleanExpression startsWith(String text) {
        return new BooleanExpression(call("STRSTARTS", Terms.of(text)));
    }

    /** Whether the string starts with the value of another expression. */
    public final BooleanExpression startsWith(StringExpression text) {
        return new BooleanExpression(call("STRSTARTS", text.term()));
    }

    /** Whether the string ends with this text. */
    public final BooleanExpression endsWith(String text) {
        return new BooleanExpression(call("STRENDS", Terms.of(text)));
    }

    /** Whether the string ends with the value of another expression. */
    public final BooleanExpression endsWith(StringExpression text) {
        return new BooleanExpression(call("STRENDS", text.term()));
    }

    /**
     * The rest of the string from a position. Unlike {@link String#substring}, the first character is at 1, as in
     * SPARQL and SQL.
     */
    public final StringExpression substr(int start) {
        return wrap(call("SUBSTR", Terms.of(start)));
    }

    /** So many characters of the string from a position, the first being at 1. */
    public final StringExpression substr(int start, int length) {
        return wrap(call("SUBSTR", Terms.of(start), Terms.of(length)));
    }

    /** What comes before the first occurrence of this text. */
    public final StringExpression substringBefore(String text) {
        return wrap(call("STRBEFORE", Terms.of(text)));
    }

    /** What comes before the first occurrence of the value of another expression. */
    public final StringExpression substringBefore(StringExpression text) {
        return wrap(call("STRBEFORE", text.term()));
    }

    /** What comes after the first occurrence of this text. */
    public final StringExpression substringAfter(String text) {
        return wrap(call("STRAFTER", Terms.of(text)));
    }

    /** What comes after the first occurrence of the value of another expression. */
    public final StringExpression substringAfter(StringExpression text) {
        return wrap(call("STRAFTER", text.term()));
    }

    /** The string with every match of a regular expression replaced. */
    public final StringExpression replaceAll(String regex, String replacement) {
        return replaceAll(regex, replacement, "");
    }

    /** The string with every match of a regular expression replaced; the flags are any of {@code i m s}. */
    public final StringExpression replaceAll(String regex, String replacement, String flags) {
        return wrap(call("REPLACE", withFlags(flags, regex, replacement)));
    }

    /** Whether a regular expression matches somewhere in the string. */
    public final BooleanExpression likeRegex(String regex) {
        return likeRegex(regex, "");
    }

    /** Whether a regular expression matches somewhere in the string; the flags are any of {@code i m s}. */
    public final BooleanExpression likeRegex(String regex, String flags) {
        return new BooleanExpression(call("REGEX", withFlags(flags, regex)));
    }

    /** The string in upper case. */
    public final StringExpression upper() {
        return wrap(call("UCASE"));
    }

    /** The string in lower case. */
    public final StringExpression lower() {
        return wrap(call("LCASE"));
    }

    /** The number of characters. */
    public final NumberExpression length() {
        return new NumberExpression(call("STRLEN"));
    }

    /** The string with what is special in an IRI percent-encoded. */
    public final StringExpression encodeForUri() {
        return wrap(call("ENCODE_FOR_URI"));
    }

    private static List<Term> withFlags(String flags, String... arguments) {
        if (!flags.matches("[ims]*")) {
            throw new IllegalArgumentException("Unsupported regex flags \"" + flags + "\"; use any of i, m and s.");
        }
        List<Term> terms = new ArrayList<>(Stream.of(arguments).map(Terms::of).toList());
        if (!flags.isEmpty()) {
            terms.add(Terms.of(flags));
        }
        return terms;
    }
}
