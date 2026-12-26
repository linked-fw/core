package cm.linked.query;

import cm.linked.TypedLiteral;
import cm.linked.wire.Term;

/**
 * An expression whose value is a literal of a datatype of its own.
 *
 * @param <T> the Java type of the value
 */
public class TypedExpression<T extends TypedLiteral>
        extends ComparableExpression<T, Operand<TypedExpression<T>>, TypedExpression<T>> {

    /** The function of an extension that compares what it computed, or {@code null}. */
    private final String equality;

    TypedExpression(Term term) {
        this(term, null);
    }

    TypedExpression(Term term, String equality) {
        super(term);
        this.equality = equality;
    }

    TypedExpression(Route route) {
        super(route);
        this.equality = null;
    }

    @Override
    final String equality() {
        return equality == null ? super.equality() : equality;
    }

    @Override
    final TypedExpression<T> wrap(Term computed) {
        return new TypedExpression<>(computed);
    }
}
