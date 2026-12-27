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
    public DateTimePath<T> where(Function<DateTimeExpression<T>, ? extends Condition> condition) {
        return new DateTimePath<>(route.filteredValue(DateTimeExpression<T>::new, condition));
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public DateTimePath<T> sharedAs(String name) {
        return new DateTimePath<>(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public DateTimePath<T> sharedWith(Selection.Item named) {
        return new DateTimePath<>(route.sharedWith(named));
    }
}
