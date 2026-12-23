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
}
