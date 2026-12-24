package cm.linked.query;

import cm.linked.wire.Term;

/** An expression whose value is a number. */
public non-sealed class NumberExpression extends ComparableExpression<Number, NumberExpression, NumberExpression>
        implements NumberOperand {

    private static final int GREATEST_POWER = 20;

    NumberExpression(Term term) {
        super(term);
    }

    NumberExpression(Route route) {
        super(route);
    }

    @Override
    final NumberExpression wrap(Term computed) {
        return new NumberExpression(computed);
    }

    /** The sum with a number. */
    public final NumberExpression plus(Number other) {
        return wrap(binary("+", Terms.of(other)));
    }

    /** The sum with another expression. */
    public final NumberExpression plus(NumberExpression other) {
        return wrap(binary("+", other.term()));
    }

    /** The difference with a number. */
    public final NumberExpression minus(Number other) {
        return wrap(binary("-", Terms.of(other)));
    }

    /** The difference with another expression. */
    public final NumberExpression minus(NumberExpression other) {
        return wrap(binary("-", other.term()));
    }

    /** The product with a number. */
    public final NumberExpression times(Number other) {
        return wrap(binary("*", Terms.of(other)));
    }

    /** The product with another expression. */
    public final NumberExpression times(NumberExpression other) {
        return wrap(binary("*", other.term()));
    }

    /** The value divided by a number. */
    public final NumberExpression divide(Number other) {
        return wrap(binary("/", Terms.of(other)));
    }

    /** The value divided by another expression. */
    public final NumberExpression divide(NumberExpression other) {
        return wrap(binary("/", other.term()));
    }

    /** The value without its sign. */
    public final NumberExpression abs() {
        return wrap(call("ABS"));
    }

    /** The nearest whole number. */
    public final NumberExpression round() {
        return wrap(call("ROUND"));
    }

    /** The nearest whole number that is not smaller. */
    public final NumberExpression ceil() {
        return wrap(call("CEIL"));
    }

    /** The nearest whole number that is not greater. */
    public final NumberExpression floor() {
        return wrap(call("FLOOR"));
    }

    /** The value multiplied by itself so many times, from 1 to 20. It is written out as multiplications. */
    public final NumberExpression power(int exponent) {
        if (exponent < 1 || exponent > GREATEST_POWER) {
            throw new IllegalArgumentException("power(…) takes a whole number from 1 to 20; got " + exponent + ".");
        }
        Term product = term();
        for (int i = 1; i < exponent; i++) {
            product = new Term.Binary("*", product, term());
        }
        return wrap(product);
    }
}
