package cm.linked.query;

import cm.linked.wire.Term;
import java.util.function.Function;

/**
 * A property with one number at most.
 */
public final class NumberPath extends NumberExpression {

    NumberPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public NumberPath where(Function<NumberExpression, ? extends Condition> condition) {
        return new NumberPath(route.filteredValue(NumberExpression::new, condition));
    }

    /** The sum with a count. */
    public NumberExpression plus(SizeExpression count) {
        return wrap(binary("+", Terms.of(count)));
    }

    /** The difference with a count. */
    public NumberExpression minus(SizeExpression count) {
        return wrap(binary("-", Terms.of(count)));
    }

    /** The product with a count. */
    public NumberExpression times(SizeExpression count) {
        return wrap(binary("*", Terms.of(count)));
    }

    /** The value divided by a count. */
    public NumberExpression divide(SizeExpression count) {
        return wrap(binary("/", Terms.of(count)));
    }

    /** Whether the value is a count. */
    public BooleanExpression eq(SizeExpression count) {
        return new BooleanExpression(binary("=", Terms.of(count)));
    }

    /** Whether the value is another than a count. */
    public BooleanExpression neq(SizeExpression count) {
        return new BooleanExpression(binary("!=", Terms.of(count)));
    }

    /** Whether the value is greater than a count. */
    public BooleanExpression gt(SizeExpression count) {
        return new BooleanExpression(binary(">", Terms.of(count)));
    }

    /** Whether the value is a count or greater. */
    public BooleanExpression gte(SizeExpression count) {
        return new BooleanExpression(binary(">=", Terms.of(count)));
    }

    /** Whether the value is less than a count. */
    public BooleanExpression lt(SizeExpression count) {
        return new BooleanExpression(binary("<", Terms.of(count)));
    }

    /** Whether the value is a count or less. */
    public BooleanExpression lte(SizeExpression count) {
        return new BooleanExpression(binary("<=", Terms.of(count)));
    }

    /** The value, or a count when there is none. */
    public NumberExpression defaultTo(SizeExpression count) {
        return wrap(call("COALESCE", Terms.of(count)));
    }

    /** Whether the value is one of these. */
    public BooleanExpression oneOf(NumberOperand... numbers) {
        return among(false, numbers);
    }

    /** Whether the value is none of these. */
    public BooleanExpression notOneOf(NumberOperand... numbers) {
        return among(true, numbers);
    }

    private BooleanExpression among(boolean negated, NumberOperand... numbers) {
        return new BooleanExpression(new Term.In(
                negated,
                term(),
                Checks.each("The numbers", numbers).stream().map(Terms::of).toList()));
    }
}
