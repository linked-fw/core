package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.query.Changed;
import cm.linked.query.DeleteResult;
import cm.linked.query.GraphResult;
import cm.linked.query.Row;
import cm.linked.shape.Shape;
import com.fasterxml.jackson.databind.JsonNode;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Stream;

/** Compares what a query gives with the typed value that the contract states. */
final class Values {

    /** The properties of the fixtures that hold an ordered list, and the rows of a select that sorts them. */
    private static final Set<String> ORDERED = Set.of("keywords", "contributors", "references", "sorted rows");

    private Values() {}

    static void check(JsonNode expected, Object actual, String at) {
        if (actual instanceof Optional<?> maybe) {
            check(expected, maybe.orElse(null), at);
        } else if (expected.isNull()) {
            assertNull(actual, at);
        } else if (expected.isArray()) {
            List<?> members = new ArrayList<Object>((Collection<?>) assertInstanceOf(Collection.class, actual, at));
            assertEquals(expected.size(), members.size(), at);
            if (ORDERED.contains(at.substring(at.lastIndexOf('.') + 1))) {
                for (int i = 0; i < expected.size(); i++) {
                    check(expected.get(i), members.get(i), at + "[" + i + "]");
                }
            } else {
                inAnyOrder(expected, members, at);
            }
        } else if (expected.has("@type")) {
            scalar(expected.get("@type").textValue(), expected.get("@value").textValue(), actual, at);
        } else if (expected.isObject()) {
            object(expected, actual, at);
        } else if (expected.isIntegralNumber()) {
            assertEquals(expected.longValue(), actual, at);
        } else {
            assertEquals(expected.isBoolean() ? (Object) expected.booleanValue() : expected.textValue(), actual, at);
        }
    }

    /** Nobody asked for an order, so none of the contract is stated. */
    private static void inAnyOrder(JsonNode expected, List<?> members, String at) {
        for (JsonNode one : expected) {
            Object found = members.stream()
                    .filter(member -> matches(one, member, at))
                    .findFirst()
                    .orElseThrow(() -> new AssertionError(at + " has no " + one + "; left are " + members));
            members.remove(found);
        }
    }

    private static boolean matches(JsonNode expected, Object member, String at) {
        try {
            check(expected, member, at);
            return true;
        } catch (AssertionError different) {
            return false;
        }
    }

    private static void scalar(String type, String value, Object actual, String at) {
        switch (type) {
            case "xsd:integer" -> {
                assertTrue(actual instanceof Long || actual instanceof Integer || actual instanceof BigInteger, at);
                assertEquals(new BigInteger(value), new BigInteger(actual.toString()), at);
            }
            case "xsd:decimal" -> assertEquals(
                    0, new BigDecimal(value).compareTo(assertInstanceOf(BigDecimal.class, actual, at)), at);
            case "xsd:double" -> assertEquals(Double.valueOf(value), actual, at);
            case "xsd:dateTime" -> assertEquals(Instant.parse(value), actual, at);
            case "xsd:date" -> assertEquals(LocalDate.parse(value), actual, at);
            default -> throw new IllegalArgumentException("A datatype that this test does not know: " + type);
        }
    }

    private static void object(JsonNode expected, Object actual, String at) {
        if (actual instanceof Row row) {
            Set<String> keys = new TreeSet<>(row.keys());
            if (expected.has("id")) {
                keys.add("id");
            }
            assertEquals(names(expected), keys, at);
            for (String key : keys) {
                check(expected.get(key), key.equals("id") ? row.id() : row.get(key), at + "." + key);
            }
        } else if (actual instanceof Shape shape) {
            for (String key : names(expected)) {
                Method method = method(shape, key);
                if ((expected.get(key).isNull() || expected.get(key).has("added"))
                        && method.getReturnType() == Set.class) {
                    // Not an empty set: the answer to a write does not say what is in it now.
                    assertThrows(IllegalStateException.class, () -> call(method, shape), at + "." + key);
                    check(expected.get(key), Row.of(shape).get(key), at + "." + key);
                } else {
                    check(expected.get(key), call(method, shape), at + "." + key);
                }
            }
        } else if (actual instanceof Changed changed) {
            assertEquals(Set.of("added", "removed"), names(expected), at);
            check(expected.get("added"), changed.added(), at + ".added");
            check(expected.get("removed"), changed.removed(), at + ".removed");
        } else if (actual instanceof DeleteResult result) {
            assertEquals(Set.of("deleted", "count"), names(expected), at);
            check(expected.get("deleted"), result.deleted(), at + ".deleted");
            assertEquals(expected.get("count").longValue(), result.count(), at);
        } else if (actual instanceof GraphResult result) {
            check(expected.get("graph"), result.graph(), at);
            check(expected.get("changed"), result.changed(), at);
        } else {
            Ref node = assertInstanceOf(Ref.class, actual, at);
            assertEquals(Set.of("id"), names(expected), at);
            assertEquals(expected.get("id").textValue(), node.id(), at);
        }
    }

    /** The method of the interface that has this name. */
    private static Method method(Shape shape, String key) {
        Class<?> type = Stream.of(shape.getClass().getInterfaces())
                .filter(Shape.class::isAssignableFrom)
                .findFirst()
                .orElseThrow();
        try {
            return type.getMethod(key);
        } catch (NoSuchMethodException e) {
            throw new AssertionError(type + " has no " + key, e);
        }
    }

    private static Object call(Method method, Shape shape) {
        try {
            return method.invoke(shape);
        } catch (InvocationTargetException e) {
            throw (RuntimeException) e.getCause();
        } catch (IllegalAccessException e) {
            throw new AssertionError(e);
        }
    }

    static Set<String> names(JsonNode object) {
        Set<String> names = new TreeSet<>();
        object.fieldNames().forEachRemaining(names::add);
        return names;
    }
}
