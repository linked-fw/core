package cm.linked.conformance;

import cm.linked.conformance.Cases.DoesNotCompile;
import cm.linked.shape.HashTexts;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.ShapeSource;
import cm.linked.shape.ShapeSync;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.function.Supplier;

/** Collects the cases about shapes as they are written with this library. */
final class ShapeLayer {

    private final Map<String, Object> entries = new LinkedHashMap<>();
    private String feature;

    /**
     * Something to look up.
     *
     * @param value gives an IRI, a boolean, nothing, or a list of these
     */
    record Result(Supplier<Object> value) {}

    /**
     * Shapes as Turtle.
     *
     * @param text gives the text, or nothing
     */
    record Turtle(Supplier<Optional<String>> text) {}

    /**
     * A hash.
     *
     * @param texts gives the text that is hashed, and the hash
     */
    record Hash(Supplier<String[]> texts) {}

    /**
     * A sync.
     *
     * @param registered the shapes in the registry, after those of the library
     * @param tasks starts it
     */
    record Sync(List<ShapeSource> registered, Function<ShapeSync, List<ShapeSync.Task>> tasks) {

        ShapeRegistry registry() {
            return new ShapeRegistry().register(registered.toArray(ShapeSource[]::new));
        }
    }

    ShapeLayer feature(String id) {
        this.feature = id;
        return this;
    }

    ShapeLayer result(String name, Supplier<Object> value) {
        return put(name, new Result(() -> plain(value.get())));
    }

    ShapeLayer turtle(String name, Supplier<String> text) {
        return put(name, new Turtle(() -> Optional.of(text.get())));
    }

    ShapeLayer maybeTurtle(String name, Supplier<Optional<String>> text) {
        return put(name, new Turtle(text));
    }

    ShapeLayer hash(String name, ShapeSource shape) {
        return put(name, new Hash(() -> HashTexts.of(shape)));
    }

    ShapeLayer hash(String name, Supplier<String[]> texts) {
        return put(name, new Hash(texts));
    }

    ShapeLayer sync(String name, List<ShapeSource> registered, Function<ShapeSync, List<ShapeSync.Task>> tasks) {
        return put(name, new Sync(registered, tasks));
    }

    ShapeLayer doesNotCompile(String name, String reason, String code, String error) {
        return put(name, new DoesNotCompile(reason, code, error));
    }

    Map<String, Object> entries() {
        return entries;
    }

    private ShapeLayer put(String name, Object entry) {
        String id = feature + "/" + name;
        if (entries.putIfAbsent(id, entry) != null) {
            throw new IllegalStateException("Two entries for " + id);
        }
        return this;
    }

    /** Shapes and properties as their IRIs. */
    private static Object plain(Object value) {
        if (value instanceof ShapeDefinition shape) {
            return shape.id();
        } else if (value instanceof cm.linked.shape.PropertyDefinition property) {
            return property.id();
        } else if (value instanceof Optional<?> found) {
            return plain(found.orElse(null));
        } else if (value instanceof Collection<?> items) {
            return items.stream().map(ShapeLayer::plain).collect(java.util.stream.Collectors.toList());
        }
        return value;
    }
}
