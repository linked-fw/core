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
        return route.field(false, null);
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public AnySetPath sharedAs(String name) {
        return new AnySetPath(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public AnySetPath sharedWith(Selection.Item named) {
        return new AnySetPath(route.sharedWith(named));
    }
}
