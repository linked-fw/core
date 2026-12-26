package cm.linked.query;

import cm.linked.wire.Term;
import java.time.temporal.Temporal;

/**
 * An expression whose value is a date, with or without a time.
 *
 * @param <T> the Java type of the value, such as {@link java.time.Instant} or {@link java.time.LocalDate}
 */
public class DateTimeExpression<T extends Temporal>
        extends ComparableExpression<T, DateTimeExpression<?>, DateTimeExpression<T>> {

    DateTimeExpression(Term term) {
        super(term);
    }

    DateTimeExpression(Route route) {
        super(route);
    }

    @Override
    final DateTimeExpression<T> wrap(Term computed) {
        return new DateTimeExpression<>(computed);
    }

    /** The year. */
    public final NumberExpression year() {
        return new NumberExpression(call("YEAR"));
    }

    /** The month, from 1. */
    public final NumberExpression month() {
        return new NumberExpression(call("MONTH"));
    }

    /** The day of the month. */
    public final NumberExpression day() {
        return new NumberExpression(call("DAY"));
    }

    /** The hour of the day. */
    public final NumberExpression hours() {
        return new NumberExpression(call("HOURS"));
    }

    /** The minute of the hour. */
    public final NumberExpression minutes() {
        return new NumberExpression(call("MINUTES"));
    }

    /** The second of the minute, with its fraction. */
    public final NumberExpression seconds() {
        return new NumberExpression(call("SECONDS"));
    }

    /** The offset from UTC as a duration ({@code xsd:dayTimeDuration}). */
    public final AnyExpression timezone() {
        return new AnyExpression(call("TIMEZONE"));
    }

    /** The offset from UTC as text, such as {@code "Z"} or {@code "+01:00"}. */
    public final StringExpression tz() {
        return new StringExpression(call("TZ"));
    }
}
