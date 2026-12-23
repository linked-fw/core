package cm.linked.query;

import cm.linked.wire.Term;
import java.util.stream.Stream;

/**
 * An expression whose type is only known where the query runs, such as a field of a grouped select. It compares with
 * any value: a string, a number, a boolean, a date, a {@link NodeReference} or an expression.
 */
public final class AnyExpression extends Expression {

    AnyExpression(Term term) {
        super(term);
    }

    /** Whether the value is this one. */
    public BooleanExpression eq(Object value) {
        return new BooleanExpression(binary("=", Terms.of(value)));
    }

    /** Whether the value is another than this one. */
    public BooleanExpression ne(Object value) {
        return new BooleanExpression(binary("!=", Terms.of(value)));
    }

    /** Whether the value is greater than this one. */
    public BooleanExpression gt(Object value) {
        return new BooleanExpression(binary(">", Terms.of(value)));
    }

    /** Whether the value is this one or greater. */
    public BooleanExpression ge(Object value) {
        return new BooleanExpression(binary(">=", Terms.of(value)));
    }

    /** Whether the value is less than this one. */
    public BooleanExpression lt(Object value) {
        return new BooleanExpression(binary("<", Terms.of(value)));
    }

    /** Whether the value is this one or less. */
    public BooleanExpression le(Object value) {
        return new BooleanExpression(binary("<=", Terms.of(value)));
    }

    /** Whether the value is one of these. */
    public BooleanExpression in(Object... values) {
        return new BooleanExpression(
                new Term.In(false, term(), Stream.of(values).map(Terms::of).toList()));
    }

    /** Whether the value is none of these. */
    public BooleanExpression notIn(Object... values) {
        return new BooleanExpression(
                new Term.In(true, term(), Stream.of(values).map(Terms::of).toList()));
    }

    /** The same expression, known to be a string. */
    public StringExpression asString() {
        return new StringExpression(term());
    }

    /** The same expression, known to be a number. */
    public NumberExpression asNumber() {
        return new NumberExpression(term());
    }

    /** The same expression, known to be a date with a time. */
    public DateTimeExpression<java.time.Instant> asDateTime() {
        return new DateTimeExpression<>(term());
    }
}
