package cm.linked.query;

import cm.linked.wire.Term;
import java.time.temporal.Temporal;

/**
 * A property with any number of dates, or one read across a set of nodes.
 *
 * @param <T> the Java type of the values
 */
public final class DateTimeSetPath<T extends Temporal>
        extends ValueSetPath<T, DateTimeExpression<?>, DateTimeExpression<T>> {

    DateTimeSetPath(Route route) {
        super(route);
    }

    @Override
    DateTimeExpression<T> wrap(Term computed) {
        return new DateTimeExpression<>(computed);
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public DateTimeSetPath<T> sharedAs(String name) {
        return new DateTimeSetPath<>(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public DateTimeSetPath<T> sharedWith(Selection.Item named) {
        return new DateTimeSetPath<>(route.sharedWith(named));
    }
}
