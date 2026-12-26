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
}
