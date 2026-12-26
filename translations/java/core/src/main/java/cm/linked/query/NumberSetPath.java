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
}
