package cm.linked.query;

import cm.linked.wire.Term;

/**
 * A property with any number of numbers, or one read across a set of nodes.
 */
public final class NumberSetPath extends ValueSetPath<Number, NumberExpression, NumberExpression> {

    NumberSetPath(Route route) {
        super(route);
    }

    @Override
    NumberExpression wrap(Term computed) {
        return new NumberExpression(computed);
    }

    /** Whether a count is in the set. */
    public BooleanExpression eq(SizeExpression count) {
        return new BooleanExpression(new Term.Binary("=", route.term(), Terms.of(count)));
    }
}
