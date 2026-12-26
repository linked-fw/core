package cm.linked.query;

import cm.linked.TypedLiteral;
import cm.linked.wire.Term;

/**
 * A property with any number of literals of a datatype of its own, or one read across a set of nodes.
 *
 * @param <T> the Java type of the values
 */
public final class TypedSetPath<T extends TypedLiteral>
        extends ValueSetPath<T, Operand<TypedExpression<T>>, TypedExpression<T>> {

    TypedSetPath(Route route) {
        super(route);
    }

    @Override
    TypedExpression<T> wrap(Term computed) {
        return new TypedExpression<>(computed);
    }
}
