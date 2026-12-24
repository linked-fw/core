package cm.linked.query;

import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;

/**
 * A set of literals.
 *
 * @param <V> the Java type of the values
 * @param <O> the expressions they can be compared with
 * @param <E> the expression of one of them
 */
public abstract class ValueSetPath<V, O extends Expression, E extends LiteralExpression<V, O, E>>
        extends Selection.Item {

    final Route route;

    ValueSetPath(Route route) {
        this.route = route;
    }

    abstract E wrap(Term computed);

    /** Whether this value is in the set. */
    public final BooleanExpression has(V value) {
        return new BooleanExpression(new Term.Binary("=", route.term(), Terms.of(value)));
    }

    /** Whether the value of an expression is in the set. */
    public final BooleanExpression has(O value) {
        return new BooleanExpression(new Term.Binary("=", route.term(), Terms.of(value)));
    }

    /** The number of values. */
    public final SizeExpression size() {
        return new SizeExpression(route);
    }

    /** The smallest value. */
    public final E min() {
        route.checkSubject();
        return wrap(new Term.Aggregate("min", route.term()));
    }

    /** The largest value. */
    public final E max() {
        route.checkSubject();
        return wrap(new Term.Aggregate("max", route.term()));
    }

    @Override
    final Field toField() {
        return new Field(route.selectable(), null, false, null, route.filter, null);
    }
}
