package cm.linked.shape;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.ServiceLoader;

/**
 * Every shape the application has: those on the class path, found through {@link ShapeProvider}, and those registered
 * by hand.
 */
public final class ShapeRegistry {

    private static final Map<String, ShapeDefinition> SHAPES = new LinkedHashMap<>();
    private static boolean loaded;

    private ShapeRegistry() {}

    /** All shapes, each once. */
    public static Collection<ShapeDefinition> all() {
        synchronized (SHAPES) {
            load();
            return List.copyOf(SHAPES.values());
        }
    }

    /** The shape with this IRI. */
    public static Optional<ShapeDefinition> find(String shapeId) {
        synchronized (SHAPES) {
            load();
            return Optional.ofNullable(SHAPES.get(shapeId));
        }
    }

    /** The first shape whose nodes are of this class. */
    public static Optional<ShapeDefinition> findByTargetClass(String classIri) {
        return all().stream()
                .filter(shape -> classIri.equals(shape.targetClass()))
                .findFirst();
    }

    /** Adds a shape that was built by hand, unless there is one with its IRI. A generated model needs no call. */
    public static void register(ShapeDefinition shape) {
        synchronized (SHAPES) {
            SHAPES.putIfAbsent(shape.id(), shape);
        }
    }

    private static void load() {
        if (loaded) {
            return;
        }
        loadFrom(ShapeRegistry.class.getClassLoader());
        ClassLoader application = Thread.currentThread().getContextClassLoader();
        if (application != null && application != ShapeRegistry.class.getClassLoader()) {
            loadFrom(application);
        }
        loaded = true;
    }

    private static void loadFrom(ClassLoader loader) {
        for (ShapeProvider provider : ServiceLoader.load(ShapeProvider.class, loader)) {
            register(provider.shape());
        }
    }
}
