package cm.linked.query;

import cm.linked.Ref;
import cm.linked.wire.Json;
import cm.linked.wire.Term;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

/** Turns Java values into terms. */
final class Terms {

    private Terms() {}

    /** The term of a string, number, boolean, date, node reference or expression. */
    static Term of(Object value) {
        if (value == null) {
            throw new IllegalArgumentException("null is no value to compare with; use isNull() or isNotNull().");
        }
        if (value instanceof Expression expression) {
            return expression.term();
        } else if (value instanceof NodeReference node) {
            return of(node);
        } else if (value instanceof String || value instanceof Boolean) {
            return new Term.Value(value);
        } else if (value instanceof Number number) {
            return new Term.Value(Json.toDouble(number));
        } else if (value instanceof Enum<?>) {
            throw new IllegalArgumentException("An enum is no value; give its name() or another string for it.");
        }
        return new Term.Value(instant(value));
    }

    static Term of(NodeReference node) {
        if (node instanceof Ref ref) {
            return new Term.Node(ref.id());
        } else if (node instanceof Context context) {
            return new Term.Context(context.name(), null);
        }
        throw new IllegalArgumentException(
                node == null ? "null is no node to compare with; use isNull()." : "Not a reference to a node: " + node);
    }

    static Term of(Condition condition) {
        if (condition instanceof BooleanExpression expression) {
            return expression.term();
        } else if (condition instanceof SetCondition set) {
            return set.term();
        }
        throw new IllegalArgumentException("A condition is needed, such as p.name.eq(\"Moa\"); got " + condition + ".");
    }

    private static Instant instant(Object value) {
        Instant instant;
        if (value instanceof Instant exact) {
            instant = exact;
        } else if (value instanceof OffsetDateTime dateTime) {
            instant = dateTime.toInstant();
        } else if (value instanceof ZonedDateTime dateTime) {
            instant = dateTime.toInstant();
        } else if (value instanceof LocalDate date) {
            instant = date.atStartOfDay(ZoneOffset.UTC).toInstant();
        } else {
            throw new IllegalArgumentException("A " + value.getClass().getName()
                    + " is no value. Use a String, a Number, a Boolean, an Instant, an OffsetDateTime, a ZonedDateTime "
                    + "or a LocalDate.");
        }
        return instant.truncatedTo(ChronoUnit.MILLIS);
    }
}
