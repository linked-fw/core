package cm.linked.query;

import cm.linked.wire.Term;

/**
 * A property with any number of booleans, or one read across a set of nodes.
 */
public final class BooleanSetPath extends ValueSetPath<Boolean, BooleanValue, BooleanExpression> {

    BooleanSetPath(Route route) {
        super(route);
    }

    @Override
    BooleanExpression wrap(Term computed) {
        return new BooleanExpression(computed);
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public BooleanSetPath sharedAs(String name) {
        return new BooleanSetPath(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public BooleanSetPath sharedWith(Selection.Item named) {
        return new BooleanSetPath(route.sharedWith(named));
    }
}
