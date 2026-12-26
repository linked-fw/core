package cm.linked.query;

import cm.linked.TypedLiteral;
import cm.linked.wire.Term;
import java.util.stream.Stream;

/**
 * An expression whose type is only known where the query runs, such as a field of a grouped select. It compares with
 * any value: a string, a number, a boolean, a date, a {@link NodeReference} or an {@link Operand}.
 */
public class AnyExpression extends Expression implements Operand<AnyExpression> {

    AnyExpression(Term term) {
        super(term);
    }

    AnyExpression(Route route) {
        super(route);
    }

    /** Whether the value is this one. */
    public final BooleanExpression eq(Object value) {
        return new BooleanExpression(binary("=", Terms.of(value)));
    }

    /** Whether the value is another than this one. */
    public final BooleanExpression neq(Object value) {
        return new BooleanExpression(binary("!=", Terms.of(value)));
    }

    /** Whether the value is greater than this one. */
    public final BooleanExpression gt(Object value) {
        return new BooleanExpression(binary(">", Terms.of(value)));
    }

    /** Whether the value is this one or greater. */
    public final BooleanExpression gte(Object value) {
        return new BooleanExpression(binary(">=", Terms.of(value)));
    }

    /** Whether the value is less than this one. */
    public final BooleanExpression lt(Object value) {
        return new BooleanExpression(binary("<", Terms.of(value)));
    }

    /** Whether the value is this one or less. */
    public final BooleanExpression lte(Object value) {
        return new BooleanExpression(binary("<=", Terms.of(value)));
    }

    /** Whether the value is one of these. */
    public final BooleanExpression oneOf(Object... values) {
        return new BooleanExpression(new Term.In(
                false,
                term(),
                Stream.of(Checks.given(values, "The values")).map(Terms::of).toList()));
    }

    /** Whether the value is none of these. */
    public final BooleanExpression notOneOf(Object... values) {
        return new BooleanExpression(new Term.In(
                true,
                term(),
                Stream.of(Checks.given(values, "The values")).map(Terms::of).toList()));
    }

    /** The value, or this one when there is none. */
    public final AnyExpression defaultTo(Object fallback) {
        return new AnyExpression(call("COALESCE", Terms.of(fallback)));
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

    /** The same expression, known to be a literal of a datatype of its own. */
    public final <T extends TypedLiteral> TypedExpression<T> asLiteral(Class<T> type) {
        Checks.given(type, "The type");
        return new TypedExpression<>(term());
    }

    /** The same expression, known to be a date with a time. */
    public final DateTimeExpression<java.time.Instant> asDateTime() {
        return new DateTimeExpression<>(term());
    }
}
