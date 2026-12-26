package cm.linked.query;

import cm.linked.wire.Term;
import java.util.stream.Stream;

/**
 * An expression whose type is only known where the query runs, such as a field of a grouped select. It compares with
 * any value: a string, a number, a boolean, a date, a {@link NodeReference} or an expression.
 */
public class AnyExpression extends Expression {

    AnyExpression(Term term) {
        super(term);
    }

    AnyExpression(Route route) {
        super(route);
    }

    /** Whether the value is this one. */
    public final BooleanExpression eq(Object value) {
        return new BooleanExpression(binary("=", Terms.argument(this, value)));
    }

    /** Whether the value is another than this one. */
    public final BooleanExpression neq(Object value) {
        return new BooleanExpression(binary("!=", Terms.argument(this, value)));
    }

    /** Whether the value is greater than this one. */
    public final BooleanExpression gt(Object value) {
        return new BooleanExpression(binary(">", Terms.argument(this, value)));
    }

    /** Whether the value is this one or greater. */
    public final BooleanExpression gte(Object value) {
        return new BooleanExpression(binary(">=", Terms.argument(this, value)));
    }

    /** Whether the value is less than this one. */
    public final BooleanExpression lt(Object value) {
        return new BooleanExpression(binary("<", Terms.argument(this, value)));
    }

    /** Whether the value is this one or less. */
    public final BooleanExpression lte(Object value) {
        return new BooleanExpression(binary("<=", Terms.argument(this, value)));
    }

    /** Whether the value is one of these. */
    public final BooleanExpression oneOf(Object... values) {
        return new BooleanExpression(new Term.In(
                false,
                term(),
                Stream.of(Checks.given(values, "The values"))
                        .map(value -> Terms.argument(this, value))
                        .toList()));
    }

    /** Whether the value is none of these. */
    public final BooleanExpression notOneOf(Object... values) {
        return new BooleanExpression(new Term.In(
                true,
                term(),
                Stream.of(Checks.given(values, "The values"))
                        .map(value -> Terms.argument(this, value))
                        .toList()));
    }

    /** The same expression, known to be a string. */
    public final StringExpression asString() {
        return new StringExpression(term());
    }

    /** The same expression, known to be a number. */
    public final NumberExpression asNumber() {
        return new NumberExpression(term());
    }

    /**
     * The same expression, known to be a boolean. Of a property that states no datatype it is a condition with others,
     * {@code p.name.eq("Moa").and(p.flag.asBoolean())}, or with {@code not()}, but not by itself.
     */
    public final BooleanExpression asBoolean() {
        return new BooleanExpression(term());
    }

    /** The same expression, known to be a date with a time. */
    public final DateTimeExpression<java.time.Instant> asDateTime() {
        return new DateTimeExpression<>(term());
    }
}
