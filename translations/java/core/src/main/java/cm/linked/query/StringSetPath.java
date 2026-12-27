package cm.linked.query;

import cm.linked.wire.Term;

/**
 * A property with any number of strings, or one read across a set of nodes.
 */
public final class StringSetPath extends ValueSetPath<String, Operand<StringExpression>, StringExpression> {

    StringSetPath(Route route) {
        super(route);
    }

    @Override
    StringExpression wrap(Term computed) {
        return new StringExpression(computed);
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public StringSetPath sharedAs(String name) {
        return new StringSetPath(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public StringSetPath sharedWith(Selection.Item named) {
        return new StringSetPath(route.sharedWith(named));
    }
}
