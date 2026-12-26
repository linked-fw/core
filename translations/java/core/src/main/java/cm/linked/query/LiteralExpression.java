package cm.linked.query;

import cm.linked.wire.Term;
import java.util.Collection;
import java.util.List;
import java.util.stream.Stream;

/**
 * An expression whose value is a literal.
 *
 * @param <V> the Java type of the value
 * @param <O> what it can be compared with
 * @param <E> the expressions computed from it that keep its type
 */
public abstract class LiteralExpression<V, O extends Operand<?>, E extends LiteralExpression<V, O, E>>
        extends Expression implements Operand<E> {

    LiteralExpression(Term term) {
        super(term);
    }

    LiteralExpression(Route route) {
        super(route);
    }

    abstract E wrap(Term computed);

    /** Whether the value is this one. */
    public final BooleanExpression eq(V value) {
        return new BooleanExpression(binary("=", Terms.of(value)));
    }

    /** Whether the value is that of another expression. */
    public final BooleanExpression eq(O other) {
        return new BooleanExpression(binary("=", Terms.of(other)));
    }

    /** Whether the value is another than this one. */
    public final BooleanExpression neq(V value) {
        return new BooleanExpression(binary("!=", Terms.of(value)));
    }

    /** Whether the value is another than that of an expression. */
    public final BooleanExpression neq(O other) {
        return new BooleanExpression(binary("!=", Terms.of(other)));
    }

    /** Whether the value is one of these. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    public final BooleanExpression oneOf(V... values) {
        return membership(false, Checks.given(values, "The values"));
    }

    /** Whether the value is that of one of these expressions; {@link Expr#val} makes one of a plain value. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    public final BooleanExpression oneOf(O... others) {
        return membership(false, Checks.given(others, "The values"));
    }

    /** Whether the value is in the collection. */
    public final BooleanExpression oneOf(Collection<? extends V> values) {
        return membership(false, Checks.ordered(values).toArray());
    }

    /** Whether the value is none of these. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    public final BooleanExpression notOneOf(V... values) {
        return membership(true, Checks.given(values, "The values"));
    }

    /** Whether the value is that of none of these expressions. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    public final BooleanExpression notOneOf(O... others) {
        return membership(true, Checks.given(others, "The values"));
    }

    /** Whether the value is not in the collection. */
    public final BooleanExpression notOneOf(Collection<? extends V> values) {
        return membership(true, Checks.ordered(values).toArray());
    }

    /** The value, or this one when there is none. */
    public final E defaultTo(V fallback) {
        return wrap(call("COALESCE", Terms.of(fallback)));
    }

    /** The value, or that of another expression when there is none. */
    public final E defaultTo(O fallback) {
        return wrap(call("COALESCE", Terms.of(fallback)));
    }

    /** The smallest of the values, among all results or in each group. */
    public final E min() {
        return wrap(new Term.Aggregate("min", term()));
    }

    /** The largest of the values, among all results or in each group. */
    public final E max() {
        return wrap(new Term.Aggregate("max", term()));
    }

    private BooleanExpression membership(boolean negated, Object[] values) {
        List<Term> members = Stream.of(values).map(Terms::of).toList();
        return new BooleanExpression(new Term.In(negated, term(), members));
    }
}
