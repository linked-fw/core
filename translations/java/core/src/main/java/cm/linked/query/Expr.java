package cm.linked.query;

import cm.linked.TypedLiteral;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.Term;
import java.time.Instant;
import java.time.temporal.Temporal;
import java.util.List;
import java.util.stream.Stream;

/** Expressions that start from no path: {@code Expr.now()}, {@code Expr.count()}, {@code Expr.concat("Dr. ", p.name)}. */
public final class Expr {

    private Expr() {}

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

    /** A plain literal of a datatype of its own where an expression is needed. */
    public static <T extends TypedLiteral> TypedExpression<T> val(T value) {
        return new TypedExpression<>(Terms.of(value));
    }

    /** These values as one string: strings, numbers, booleans, dates, typed literals, node references and operands. */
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
    public static <E extends Expression> E firstDefined(Operand<E> first, Operand<E> second, Operand<E>... more) {
        List<Term> terms = Stream.concat(Stream.of(first, second), Stream.of(more))
                .map(Terms::of)
                .toList();
        return like(first, new Term.Call("COALESCE", terms));
    }

    /** One of two values, depending on a condition. */
    public static <E extends Expression> E ifThen(BooleanValue condition, Operand<E> then, Operand<E> otherwise) {
        Term test = Terms.part(Checks.given(condition, "The condition").term());
        return like(then, new Term.Call("IF", List.of(test, Terms.of(then), Terms.of(otherwise))));
    }

    /** A computed value of the type an operand has. */
    @SuppressWarnings("unchecked")
    private static <E extends Expression> E like(Operand<E> operand, Term computed) {
        if (operand instanceof LiteralExpression<?, ?, ?> literal) {
            return (E) literal.wrap(computed);
        } else if (operand instanceof ValueSetPath<?, ?, ?> set) {
            return (E) set.wrap(computed);
        }
        return (E) (operand instanceof SizeExpression ? new NumberExpression(computed) : new AnyExpression(computed));
    }

    /** One of two strings, depending on a condition. */
    public static StringExpression ifThen(BooleanValue condition, String then, String otherwise) {
        return ifThen(condition, val(then), val(otherwise));
    }

    /** One of two numbers, depending on a condition. */
    public static NumberExpression ifThen(BooleanValue condition, Number then, Number otherwise) {
        return ifThen(condition, val(then), val(otherwise));
    }

    /** Whether a condition does not hold; the same as {@code condition.not()}. */
    public static BooleanExpression not(BooleanValue condition) {
        return Checks.given(condition, "The condition").not();
    }

    /** Whether a condition on a set does not hold; the same as {@code condition.not()}. */
    public static SetCondition not(SetCondition condition) {
        return Checks.given(condition, "The condition").not();
    }
}
