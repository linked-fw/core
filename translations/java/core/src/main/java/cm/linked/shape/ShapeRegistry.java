package cm.linked.shape;

import cm.linked.Ref;
import cm.linked.graph.ComponentsGraph_;
import cm.linked.graph.DraftGraph_;
import cm.linked.graph.NamedGraph_;
import cm.linked.graph.OntologyGraph_;
import cm.linked.graph.OntologySync_;
import cm.linked.graph.ShapesGraph_;
import cm.linked.shacl.NodeShape_;
import cm.linked.shacl.PathList_;
import cm.linked.shacl.PathNode_;
import cm.linked.shacl.PropertyGroup_;
import cm.linked.shacl.PropertyShape_;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.ServiceLoader;
import java.util.stream.Stream;

/**
 * Shapes by their IRI. {@link #global()} has every shape on the class path; a new registry has only those that come with
 * the library, until others are registered.
 */
public final class ShapeRegistry {

    private static final ShapeRegistry GLOBAL = new ShapeRegistry();
    private static boolean discovered;

    private final Map<String, ShapeDefinition> shapes = new LinkedHashMap<>();

    /** A registry with the shapes that come with the library and no others. */
    public ShapeRegistry() {}

    /**
     * The registry of the application. It finds shapes through {@link ShapeProvider}; a generated model needs no call.
     *
     * @throws IllegalStateException when two shapes on the class path have the same IRI
     */
    public static ShapeRegistry global() {
        synchronized (GLOBAL) {
            if (!discovered) {
                GLOBAL.discover(ShapeRegistry.class.getClassLoader());
                ClassLoader application = Thread.currentThread().getContextClassLoader();
                if (application != null && application != ShapeRegistry.class.getClassLoader()) {
                    GLOBAL.discover(application);
                }
                discovered = true;
            }
        }
        return GLOBAL;
    }

    private void discover(ClassLoader loader) {
        for (ShapeProvider provider : ServiceLoader.load(ShapeProvider.class, loader)) {
            add(provider.shape());
        }
    }

    /**
     * Refuses a shape that should have been found and was not. Generated models call this on {@link #global()} before
     * their first query.
     *
     * @throws IllegalStateException with what is missing
     */
    public void checkFound(ShapeDefinition shape) {
        if (!shape.isDiscovered() || find(shape.id()).filter(shape::isSameAs).isPresent()) {
            return;
        }
        throw new IllegalStateException("The shape " + shape.id() + " (" + shape.declaredBy()
                + ") was not found on the class path, so queries could be written wrongly and ShapeSync would leave it "
                + "out. The file META-INF/services/" + ShapeProvider.class.getName() + " should list it. When jars are "
                + "merged into one, these files must be merged too: in the Maven Shade plugin with the "
                + "ServicesResourceTransformer. With a module-info.java, add: provides " + ShapeProvider.class.getName()
                + " with " + shape.name() + "_.Provider. Or register the shape before its first query: "
                + "ShapeRegistry.global().register(" + shape.name() + "_.SHAPE).");
    }

    /**
     * Refuses to go on when a shape that these extend or lead to was not found: then more may be missing, and a sync
     * would delete what is missing here.
     */
    void checkRelated(List<ShapeDefinition> shapes) {
        for (ShapeDefinition shape : shapes) {
            if (shape.parent() != null) {
                checkFound(shape.parent());
            }
            shape.properties().stream()
                    .map(PropertyDefinition::valueShape)
                    .filter(Objects::nonNull)
                    .forEach(this::checkFound);
        }
    }

    /** The shapes that come with the library, in the order every implementation has them. */
    static List<ShapeDefinition> builtIn() {
        return BuiltIn.SHAPES;
    }

    /** Apart, because the models need this class to be there first. */
    private static final class BuiltIn {
        static final List<ShapeDefinition> SHAPES = Stream.<ShapeSource>of(
                        Shape_.SHAPE,
                        NodeShape_.SHAPE,
                        PropertyShape_.SHAPE,
                        RdfListCell_.SHAPE,
                        PathNode_.SHAPE,
                        PathList_.SHAPE,
                        PropertyGroup_.SHAPE,
                        OntologySync_.SHAPE,
                        NamedGraph_.SHAPE,
                        OntologyGraph_.SHAPE,
                        ShapesGraph_.SHAPE,
                        ComponentsGraph_.SHAPE,
                        DraftGraph_.SHAPE)
                .map(ShapeSource::definition)
                .toList();
    }

    /**
     * Adds shapes. One that is there already stays in its place.
     *
     * @throws IllegalStateException when another shape has the IRI, or in the scope of a {@link ShapeCatalog}
     */
    public ShapeRegistry register(ShapeSource... added) {
        ShapeCatalog.checkNone("Registering a shape");
        for (ShapeSource source : added) {
            add(source);
        }
        return this;
    }

    private synchronized void add(ShapeSource source) {
        ShapeDefinition shape = ShapeDefinition.of(source);
        if (shape.catalog() != null) {
            throw new IllegalArgumentException("The shape " + shape.id() + " belongs to the catalog '"
                    + shape.catalog().name() + "' and cannot be registered.");
        }
        ShapeDefinition present = find(shape.id()).orElse(null);
        checkSame(present, shape);
        if (present == null || shapes.containsKey(shape.id())) {
            shapes.put(shape.id(), shape);
        }
    }

    /** Refuses two shapes with one IRI: whichever is written last would take the place of the other. */
    static void checkSame(ShapeDefinition present, ShapeDefinition other) {
        if (present != null && !present.isSameAs(other)) {
            throw new IllegalStateException("Two shapes have the IRI " + other.id() + ": " + present.declaredBy()
                    + " and " + other.declaredBy() + ". Give one of them another name.");
        }
    }

    /** All shapes: those that come with the library, and then the others in the order they were registered. */
    public synchronized List<ShapeDefinition> all() {
        List<ShapeDefinition> all = new ArrayList<>(builtIn());
        all.addAll(shapes.values());
        return List.copyOf(all);
    }

    /** The shape with this IRI. */
    public synchronized Optional<ShapeDefinition> find(String iri) {
        return builtIn().stream()
                .filter(shape -> shape.id().equals(iri))
                .findFirst()
                .or(() -> Optional.ofNullable(shapes.get(iri)));
    }

    /** The shape with this IRI. */
    public Optional<ShapeDefinition> find(Ref iri) {
        return find(iri.id());
    }

    /**
     * The shapes that extend a shape: first those that do so directly, in the order they were registered, then those
     * that extend these, and so on. {@link Shape} itself gives none, although every shape extends it.
     */
    public List<ShapeDefinition> subShapes(ShapeSource source) {
        List<ShapeDefinition> found = new ArrayList<>();
        ShapeDefinition root = ShapeDefinition.of(source);
        if (root.parent() == null) {
            return found;
        }
        List<ShapeDefinition> all = all();
        List<ShapeDefinition> level = List.of(root);
        while (!level.isEmpty()) {
            List<ShapeDefinition> next = new ArrayList<>();
            for (ShapeDefinition parent : level) {
                all.stream()
                        .filter(shape ->
                                shape.parent() != null && shape.parent().id().equals(parent.id()))
                        .forEach(next::add);
            }
            found.addAll(next);
            level = next;
        }
        return List.copyOf(found);
    }

    /**
     * The shapes that describe nodes of a class, sorted by IRI. One that extends another of them is left out: the
     * shape it extends is about the whole class.
     */
    public List<ShapeDefinition> shapesForClass(String classIri) {
        return shapesForClass(all(), classIri);
    }

    static List<ShapeDefinition> shapesForClass(List<ShapeDefinition> all, String classIri) {
        List<ShapeDefinition> about = all.stream()
                .filter(shape -> classIri.equals(shape.targetClass()))
                .toList();
        return about.stream()
                .filter(shape -> about.stream().noneMatch(shape::isSubShapeOf))
                .sorted(Comparator.comparing(ShapeDefinition::id))
                .toList();
    }

    /** The names of the packages that have shapes, sorted. */
    public List<String> packages() {
        return all().stream()
                .filter(this::countsInItsPackage)
                .map(shape -> shape.packageInfo().name())
                .distinct()
                .sorted()
                .toList();
    }

    /** The shapes of a package, sorted by IRI. */
    public List<ShapeDefinition> inPackage(String name) {
        Objects.requireNonNull(name, "name");
        return all().stream()
                .filter(shape -> shape.packageInfo().name().equals(name) && countsInItsPackage(shape))
                .sorted(Comparator.comparing(ShapeDefinition::id))
                .toList();
    }

    /** Whether the shape comes with the library. */
    static boolean isBuiltIn(ShapeDefinition shape) {
        return builtIn().contains(shape);
    }

    /** Nobody else can add shapes to the package of the library. */
    private boolean countsInItsPackage(ShapeDefinition shape) {
        return isBuiltIn(shape) || !shape.packageInfo().equals(Shape.PACKAGE);
    }
}
