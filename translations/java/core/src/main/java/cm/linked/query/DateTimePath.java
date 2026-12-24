package cm.linked.query;

import java.time.temporal.Temporal;
import java.util.function.Function;

/**
 * A property with one date at most.
 *
 * @param <T> the Java type of the value
 */
public final class DateTimePath<T extends Temporal> extends DateTimeExpression<T> {

    DateTimePath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public DateTimePath<T> filter(Function<DateTimeExpression<T>, ? extends Condition> condition) {
        return new DateTimePath<>(route.filteredValue(DateTimeExpression<T>::new, condition));
    }
}
