package cm.linked.query;

import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;

/** A property with literals of any type, or one read across a set of nodes. */
public final class AnySetPath extends Selection.Item implements Operand<AnyExpression> {

    final Route route;

    AnySetPath(Route route) {
        this.route = route;
    }

    /** Whether this value, or that of an expression, is in the set. */
    public BooleanExpression eq(Object value) {
        return new BooleanExpression(new Term.Binary("=", route.term(), Terms.of(value)));
    }

    /** The number of values. */
    public SizeExpression size() {
        return new SizeExpression(route);
    }

    /** The smallest value. */
    public AnyExpression min() {
        return new AnyExpression(new Term.Aggregate("min", route.term()));
    }

    /** The largest value. */
    public AnyExpression max() {
        return new AnyExpression(new Term.Aggregate("max", route.term()));
    }

    @Override
    Field toField() {
        return new Field(route.selectable(), null, false, null, route.filter, null);
    }
}
