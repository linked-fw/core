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

    TypedExpression(Term term) {
        super(term);
    }

    TypedExpression(Route route) {
        super(route);
    }

    @Override
    final TypedExpression<T> wrap(Term computed) {
        return new TypedExpression<>(computed);
    }
}
