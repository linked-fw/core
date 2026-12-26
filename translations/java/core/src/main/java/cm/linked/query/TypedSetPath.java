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

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public TypedSetPath<T> sharedAs(String name) {
        return new TypedSetPath<>(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public TypedSetPath<T> sharedWith(Selection.Item named) {
        return new TypedSetPath<>(route.sharedWith(named));
    }
}
