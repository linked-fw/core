package cm.linked.shape;

import cm.linked.query.DynamicShape;
import cm.linked.query.Row;
import cm.linked.query.ShapeType;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;

/**
 * Shapes that are data and not registered, for an application that serves several projects or versions: each can have
 * its own properties for the same shape IRI.
 *
 * <pre>{@code
 * ShapeCatalog branch = ShapeCatalog.fromJson("project-1#main", json);
 * branch.shape("https://example.org/shape/Task").select("title", "assignee.name").exec();
 * }</pre>
 *
 * <p>A catalog never changes, and any number of threads can use it. A query keeps the catalog it was made in.
 *
 * <p>Code that asks for a shape by its IRI with {@link DynamicShape#of(String)} can be run in a catalog with {@link
 * #withShapeCatalog}. Prefer {@link #shape} where the catalog is at hand: nothing can get mixed up then.
 */
public final class ShapeCatalog {

    /**
     * The catalog of the scope the thread is in. Not inherited: a thread of a pool would keep the catalog of whoever
     * started it.
     */
    private static final ThreadLocal<ShapeCatalog> ACTIVE = new ThreadLocal<>();

    private final String name;
    private final Map<String, ShapeDefinition> shapes;

    private ShapeCatalog(String name, String json) {
        this.name = name;
        Map<String, ShapeDefinition> all = new LinkedHashMap<>();
        ShapeRegistry.builtIn().forEach(shape -> all.put(shape.id(), shape));
        all.putAll(new ShapeJson(this).read(json, Collections.unmodifiableMap(all)));
        this.shapes = Collections.unmodifiableMap(all);
    }

    /**
     * Makes a catalog of shapes in JSON: a list with, for each shape, its metadata as {@code toWire} of the TypeScript
     * library writes it. It also holds the shapes that come with the library, always from the library: a given shape
     * with the IRI of one of these is ignored. Of two with one IRI the last counts.
     *
     * @param name what messages call the catalog
     * @throws IllegalArgumentException when the text is something else, or a shape extends or leads to one that is
     *     missing
     */
    public static ShapeCatalog fromJson(String name, String json) {
        return new ShapeCatalog(name, json);
    }

    /** What messages call the catalog. */
    public String name() {
        return name;
    }

    /** All shapes: those that come with the library, and then the others in the order they were given. */
    public List<ShapeDefinition> all() {
        return List.copyOf(shapes.values());
    }

    /** The shapes that describe nodes of a class, sorted by IRI, as {@link ShapeRegistry#shapesForClass} gives them. */
    public List<ShapeDefinition> shapesForClass(String classIri) {
        return ShapeRegistry.shapesForClass(all(), classIri);
    }

    /** The shape with this IRI. One that is registered and not in the catalog is not found. */
    public Optional<ShapeDefinition> find(String iri) {
        return Optional.ofNullable(shapes.get(iri));
    }

    /**
     * Starts queries on the shape with this IRI.
     *
     * @throws IllegalArgumentException when the catalog has no such shape
     */
    public ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> shape(String iri) {
        return DynamicShape.of(find(iri)
                .orElseThrow(
                        () -> new IllegalArgumentException("The catalog '" + name + "' has no shape " + iri + ".")));
    }

    /**
     * Runs code in which {@link DynamicShape#of(String)} looks in a catalog and nowhere else. {@code null} stands for the
     * registry, also inside the scope of a catalog. Generated models such as {@code Person_} always mean their own shape.
     *
     * <p>The scope is for this thread and ends when the code returns or throws. What the code hands to another thread,
     * such as a stage of a {@link java.util.concurrent.CompletableFuture}, runs outside of it.
     */
    public static <T> T withShapeCatalog(ShapeCatalog catalog, Supplier<T> code) {
        ShapeCatalog before = ACTIVE.get();
        activate(catalog);
        try {
            return code.get();
        } finally {
            activate(before);
        }
    }

    private static void activate(ShapeCatalog catalog) {
        if (catalog == null) {
            ACTIVE.remove();
        } else {
            ACTIVE.set(catalog);
        }
    }

    /** The catalog of the scope this thread is in, or empty for the registry. */
    public static Optional<ShapeCatalog> active() {
        return Optional.ofNullable(ACTIVE.get());
    }

    /** Refuses what works on the registry. */
    static void checkNone(String what) {
        active().ifPresent(catalog -> {
            throw new IllegalStateException(what + " works on the registry, and this code runs in the catalog '"
                    + catalog.name + "'. Do it outside withShapeCatalog(…).");
        });
    }

    @Override
    public String toString() {
        return "ShapeCatalog(" + name + ", " + shapes.size() + " shapes)";
    }
}
