package cm.linked.query;

import cm.linked.Ref;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Turns the values of rows into the types that are asked for. */
final class Values {

    private static final Map<Class<?>, Class<?>> BOXES = Map.of(
            boolean.class, Boolean.class,
            byte.class, Byte.class,
            short.class, Short.class,
            int.class, Integer.class,
            long.class, Long.class,
            float.class, Float.class,
            double.class, Double.class);

    private Values() {}

    static <T> List<T> list(String key, Object value, Class<T> type) {
        List<?> values = value instanceof List<?> many ? many : value == null ? List.of() : List.of(value);
        return values.stream().map(one -> convert(key, one, type)).toList();
    }

    static <T> Set<T> set(String key, Object value, Class<T> type) {
        return Collections.unmodifiableSet(new LinkedHashSet<>(list(key, value, type)));
    }

    /** The value as a type. A number must fit exactly, unless a fraction is asked for. */
    @SuppressWarnings("unchecked")
    static <T> T convert(String key, Object value, Class<T> type) {
        if (value == null) {
            return null;
        }
        Object converted = value;
        if (value instanceof Row row) {
            converted = type == Ref.class ? Ref.of(row.id()) : type.isAssignableFrom(Row.class) ? row : row.as(type);
        } else if (value instanceof Number number) {
            converted = number(number, type);
        } else if (value instanceof Instant instant) {
            converted = date(instant, type);
        } else if (value instanceof LocalDate day) {
            converted = date(day, type);
        }
        // A primitive type has no cast of its own, and the caller unboxes what it gets.
        if (converted == null || !BOXES.getOrDefault(type, type).isInstance(converted)) {
            throw new AnswerException(
                    key,
                    Answers.kind(value) + " is no " + type.getSimpleName()
                            + (value instanceof List ? "; use getList or getSet." : "."));
        }
        return (T) converted;
    }

    private static Object number(Number number, Class<?> type) {
        Class<?> wanted = BOXES.getOrDefault(type, type);
        if (wanted.isInstance(number)) {
            return number;
        } else if (wanted == Double.class) {
            return Double.isFinite(number.doubleValue()) ? number.doubleValue() : null;
        } else if (wanted == Float.class) {
            return Float.isFinite(number.floatValue()) ? number.floatValue() : null;
        } else if (wanted == BigDecimal.class) {
            return Answers.decimal(number);
        }
        BigInteger whole = Answers.whole(number);
        if (whole == null) {
            return null;
        } else if (wanted == BigInteger.class) {
            return whole;
        } else if (wanted == Long.class) {
            return whole.bitLength() < Long.SIZE ? whole.longValue() : null;
        } else if (wanted == Integer.class) {
            return whole.bitLength() < Integer.SIZE ? whole.intValue() : null;
        } else if (wanted == Short.class) {
            return whole.bitLength() < Short.SIZE ? whole.shortValue() : null;
        } else if (wanted == Byte.class) {
            return whole.bitLength() < Byte.SIZE ? whole.byteValue() : null;
        }
        return null;
    }

    private static Object date(Instant instant, Class<?> type) {
        if (type == OffsetDateTime.class) {
            return instant.atOffset(ZoneOffset.UTC);
        } else if (type == ZonedDateTime.class) {
            return instant.atZone(ZoneOffset.UTC);
        } else if (type == LocalDate.class) {
            return instant.atOffset(ZoneOffset.UTC).toLocalDate();
        }
        return instant;
    }

    private static Object date(LocalDate day, Class<?> type) {
        return type.isInstance(day)
                ? day
                : date(day.atStartOfDay(ZoneOffset.UTC).toInstant(), type);
    }
}
