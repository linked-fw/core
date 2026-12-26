package cm.linked.query;

import cm.linked.wire.Term;

/**
 * A property with any number of numbers, or one read across a set of nodes.
 */
public final class NumberSetPath extends ValueSetPath<Number, Operand<NumberExpression>, NumberExpression> {

    NumberSetPath(Route route) {
        super(route);
    }

    @Override
    NumberExpression wrap(Term computed) {
        return new NumberExpression(computed);
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public NumberSetPath sharedAs(String name) {
        return new NumberSetPath(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public NumberSetPath sharedWith(Selection.Item named) {
        return new NumberSetPath(route.sharedWith(named));
    }
}
