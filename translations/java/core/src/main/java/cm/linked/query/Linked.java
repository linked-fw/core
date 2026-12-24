package cm.linked.query;

import cm.linked.Prefixes;
import cm.linked.Ref;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.Term;
import java.time.Instant;
import java.time.temporal.Temporal;
import java.util.List;
import java.util.stream.Stream;

/** The functions of the DSL that belong to no path. Import them statically. */
public final class Linked {

    private Linked() {}

    /** Several selections as one: {@code fields(p.name, p.friends().name.as("friends"))}. */
    public static Fields fields(Selection... items) {
        return new Fields(items);
    }

    /** A reference to a node by its id, used exactly as given. */
    public static Ref ref(String id) {
        return Ref.of(Checks.given(id, "The id"));
    }

    /** A reference to a node by a full IRI or a prefixed name; the prefix is written out. */
    public static Ref iri(String iriOrPrefixedName) {
        return Ref.of(Prefixes.expand(Checks.given(iriOrPrefixedName, "The IRI")));
    }

    /** The time the query runs at. */
    public static DateTimeExpression<Instant> now() {
        return new DateTimeExpression<>(new Term.Call("NOW", List.of()));
    }

    /** The number of results, or of nodes in each group. */
    public static NumberExpression count() {
        return new NumberExpression(new Term.Aggregate("count", new Term.Path(PropertyPath.SELF)));
    }

    /** A plain string where an expression is needed. */
    public static StringExpression val(String value) {
        return new StringExpression(Terms.of(value));
    }

    /** A plain number where an expression is needed. */
    public static NumberExpression val(Number value) {
        return new NumberExpression(Terms.of(value));
    }

    /** A plain boolean where an expression is needed. */
    public static BooleanExpression val(boolean value) {
        return new BooleanExpression(Terms.of(value));
    }

    /** A plain date where an expression is needed. */
    public static <T extends Temporal> DateTimeExpression<T> val(T value) {
        return new DateTimeExpression<>(Terms.of(value));
    }

    /** These values as one string: strings, numbers, booleans, dates and expressions. */
    public static StringExpression concat(Object first, Object second, Object... more) {
        return new StringExpression(new Term.Call(
                "CONCAT",
                Stream.concat(Stream.of(first, second), Stream.of(Checks.given(more, "The values")))
                        .map(Terms::of)
                        .toList()));
    }

    /** The first of these that has a value. Use {@link #val} for a plain value at the end. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    public static <E extends LiteralExpression<?, ?, E>> E coalesce(
            LiteralExpression<?, ?, E> first, LiteralExpression<?, ?, E> second, LiteralExpression<?, ?, E>... more) {
        List<Term> terms = Stream.concat(Stream.of(first, second), Stream.of(more))
                .map(expression -> Checks.given(expression, "The expression").term())
                .toList();
        return first.wrap(new Term.Call("COALESCE", terms));
    }

    /** One of two values, depending on a condition. */
    public static <E extends LiteralExpression<?, ?, E>> E ifThenElse(
            BooleanExpression condition, LiteralExpression<?, ?, E> then, LiteralExpression<?, ?, E> otherwise) {
        return then.wrap(new Term.Call(
                "IF",
                List.of(
                        Terms.of((Condition) condition),
                        Checks.given(then, "The first value").term(),
                        Checks.given(otherwise, "The second value").term())));
    }

    /** One of two strings, depending on a condition. */
    public static StringExpression ifThenElse(BooleanExpression condition, String then, String otherwise) {
        return ifThenElse(condition, val(then), val(otherwise));
    }

    /** One of two numbers, depending on a condition. */
    public static NumberExpression ifThenElse(BooleanExpression condition, Number then, Number otherwise) {
        return ifThenElse(condition, val(then), val(otherwise));
    }

    /** Whether a condition does not hold; the same as {@code condition.not()}. */
    public static BooleanExpression not(BooleanExpression condition) {
        return Checks.given(condition, "The condition").not();
    }

    /** Whether a condition on a set does not hold; the same as {@code condition.not()}. */
    public static SetCondition not(SetCondition condition) {
        return Checks.given(condition, "The condition").not();
    }
}
