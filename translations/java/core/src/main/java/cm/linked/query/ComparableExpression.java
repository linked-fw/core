package cm.linked.query;

import cm.linked.wire.Term;

/**
 * A literal with an order: a string, a number or a date.
 *
 * @param <V> the Java type of the value
 * @param <O> the expressions it can be compared with
 * @param <E> the expressions computed from it that keep its type
 */
public abstract class ComparableExpression<V, O extends Expression, E extends ComparableExpression<V, O, E>>
        extends LiteralExpression<V, O, E> {

    ComparableExpression(Term term) {
        super(term);
    }

    ComparableExpression(Route route) {
        super(route);
    }

    /** Whether the value is greater than this one. */
    public final BooleanExpression gt(V value) {
        return new BooleanExpression(binary(">", Terms.of(value)));
    }

    /** Whether the value is greater than that of another expression. */
    public final BooleanExpression gt(O other) {
        return new BooleanExpression(binary(">", Terms.of(other)));
    }

    /** Whether the value is this one or greater. */
    public final BooleanExpression gte(V value) {
        return new BooleanExpression(binary(">=", Terms.of(value)));
    }

    /** Whether the value is that of another expression or greater. */
    public final BooleanExpression gte(O other) {
        return new BooleanExpression(binary(">=", Terms.of(other)));
    }

    /** Whether the value is less than this one. */
    public final BooleanExpression lt(V value) {
        return new BooleanExpression(binary("<", Terms.of(value)));
    }

    /** Whether the value is less than that of another expression. */
    public final BooleanExpression lt(O other) {
        return new BooleanExpression(binary("<", Terms.of(other)));
    }

    /** Whether the value is this one or less. */
    public final BooleanExpression lte(V value) {
        return new BooleanExpression(binary("<=", Terms.of(value)));
    }

    /** Whether the value is that of another expression or less. */
    public final BooleanExpression lte(O other) {
        return new BooleanExpression(binary("<=", Terms.of(other)));
    }
}
