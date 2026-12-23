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
}
