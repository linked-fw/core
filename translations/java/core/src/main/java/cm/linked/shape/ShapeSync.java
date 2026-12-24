package cm.linked.shape;

import cm.linked.Ref;
import cm.linked.UnknownPrefixException;
import cm.linked.ontology.Graphs;
import cm.linked.query.Mutation;
import cm.linked.query.Query;
import cm.linked.shacl.NodeShape;
import cm.linked.shacl.NodeShape_;
import cm.linked.storage.Dataset;
import cm.linked.wire.Internals;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Stores the shapes of an application in a dataset, as SHACL. A shape is stored with its {@link ShapeHash}, so the next
 * sync writes only what changed.
 *
 * <pre>{@code
 * ShapeSync.to(dataset).all().forEach(Runnable::run);
 * }</pre>
 *
 * <p>There is a {@link Task} for each shape to write. They do not depend on each other: run them in turn, or {@code
 * CompletableFuture.runAsync(task)}, and go on after one that failed if you like. What the dataset throws is passed on
 * as it is.
 */
public final class ShapeSync {

    /**
     * Which stored shapes that are not registered a sync deletes. That a shape is not registered only means that this
     * application did not load it: it may belong to another one that writes to the same dataset, or to a jar that is not
     * on the class path here.
     */
    public enum OrphanScope {
        /** Delete none. */
        NONE,
        /**
         * Delete those in the namespaces of the shapes that are synced, such as {@code https://acme.example/shape/crm/}.
         * This leaves other packages alone, but not the rest of a package that is loaded in part.
         */
        OWNED_NAMESPACES,
        /** Delete them all. Only for the one application that writes to the dataset, with every shape loaded. */
        ALL
    }

    private final Dataset dataset;
    private final ShapeRegistry registry;
    private final boolean forced;
    private final OrphanScope orphans;

    private ShapeSync(Dataset dataset, ShapeRegistry registry, boolean forced, OrphanScope orphans) {
        this.dataset = dataset;
        this.registry = registry;
        this.forced = forced;
        this.orphans = orphans;
    }

    /** A sync of the shapes on the class path that writes to a dataset. */
    public static ShapeSync to(Dataset dataset) {
        return to(dataset, ShapeRegistry.global());
    }

    /** A sync of the shapes in a registry that writes to a dataset. */
    public static ShapeSync to(Dataset dataset, ShapeRegistry registry) {
        ShapeCatalog.checkNone("A sync of shapes");
        return new ShapeSync(
                Objects.requireNonNull(dataset, "The dataset must not be null."),
                Objects.requireNonNull(registry, "The registry must not be null."),
                false,
                OrphanScope.NONE);
    }

    /** The same sync, writing every shape without looking whether it changed. */
    public ShapeSync forced() {
        return new ShapeSync(dataset, registry, true, orphans);
    }

    /** The same sync, with another way to treat stored shapes that are not in the code; {@link #all()} uses it. */
    public ShapeSync orphans(OrphanScope choice) {
        return new ShapeSync(dataset, registry, forced, choice);
    }

    /**
     * Reads what is stored and gives a task for each shape to write, and for each to delete. The shapes that describe
     * shapes are among them.
     *
     * @throws IllegalStateException when the registry has no shapes of its own and all others would be deleted, or a
     *     shape has the IRI of a constraint
     *     that is generated for another one
     * @throws UnsupportedOperationException when a shape has a path that cannot be stored, unless {@link #forced()}
     */
    public List<Task> all() {
        ShapeCatalog.checkNone("A sync of shapes");
        List<ShapeDefinition> shapes = registry.all().stream()
                .filter(shape -> ShapeRegistry.isBuiltIn(shape) || !isOfTheLibrary(shape))
                .toList();
        if (orphans == OrphanScope.ALL && shapes.stream().allMatch(ShapeRegistry::isBuiltIn)) {
            throw new IllegalStateException("There are no shapes to sync but those of the library, so ALL would delete "
                    + "every other stored shape. Is the annotation processor running, and are the shapes on the class "
                    + "path?");
        }
        if (registry == ShapeRegistry.global()) {
            registry.checkRelated(shapes);
        }
        shapes.forEach(this::checkGenerated);
        List<Task> tasks = new ArrayList<>();
        if (forced) {
            shapes.forEach(shape -> tasks.add(new Task(shape.id(), () -> write(shape))));
        } else {
            Map<String, String> stored = storedHashes(dataset, shapes);
            // Every hash is computed before anything is written: a path that cannot be stored stops the sync here.
            for (ShapeDefinition shape : shapes) {
                if (!isStored(shape, stored.get(shape.id()))) {
                    tasks.add(new Task(shape.id(), () -> write(shape)));
                }
            }
        }
        if (orphans != OrphanScope.NONE) {
            orphans(shapes)
                    .forEach(
                            iri -> tasks.add(new Task(iri, () -> dataset.deleteQuery(NodeShape_.delete(Ref.of(iri))))));
        }
        return List.copyOf(tasks);
    }

    /** The task to write one shape, if it changed. It reads what is stored when it runs. */
    public Task one(ShapeSource shape) {
        ShapeDefinition definition = ShapeDefinition.of(shape);
        if (registry == ShapeRegistry.global()) {
            registry.checkFound(definition);
        }
        ShapeDefinition registered = registered(definition.id());
        ShapeRegistry.checkSame(registered, definition);
        return one(registered);
    }

    /** The task to write the registered shape with this IRI, if it changed. It reads what is stored when it runs. */
    public Task one(String iri) {
        return one(registered(iri));
    }

    private ShapeDefinition registered(String iri) {
        return registry.find(iri)
                .orElseThrow(() -> new IllegalArgumentException("No shape is registered as " + iri + "."));
    }

    private Task one(ShapeDefinition shape) {
        ShapeCatalog.checkNone("A sync of shapes");
        if (isOfTheLibrary(shape)) {
            throw new IllegalArgumentException("The shape " + shape.id() + " belongs to the package of the library; "
                    + "all() writes those that come with it.");
        }
        checkGenerated(shape);
        return new Task(shape.id(), () -> {
            String stored =
                    forced ? null : storedHashes(dataset, List.of(shape)).get(shape.id());
            if (!isStored(shape, stored)) {
                write(shape);
            }
        });
    }

    private static boolean isOfTheLibrary(ShapeDefinition shape) {
        return shape.packageInfo().name().equals(Shape.PACKAGE.name());
    }

    private void checkGenerated(ShapeDefinition shape) {
        for (String iri : ShapeData.generatedIris(shape)) {
            registry.find(iri).ifPresent(other -> {
                throw new IllegalStateException("The shape " + iri + " has the IRI of the constraint that is generated "
                        + "for an owned property of " + shape.id() + ". Give it another name.");
            });
        }
    }

    /** The hashes of those of the shapes that are stored one by one, in the default graph. */
    static Map<String, String> storedHashes(Dataset dataset, List<ShapeDefinition> shapes) {
        if (shapes.isEmpty()) {
            return Map.of();
        }
        List<Ref> iris = shapes.stream().map(shape -> Ref.of(shape.id())).toList();
        Map<String, String> hashes = new HashMap<>();
        for (NodeShape stored :
                stored(dataset, NodeShape_.select(n -> n.shapeHash).forIds(iris).from(Graphs.default_))) {
            if (stored.shapeHash() != null) {
                hashes.put(stored.id(), stored.shapeHash());
            }
        }
        return hashes;
    }

    private List<String> orphans(List<ShapeDefinition> shapes) {
        Set<String> known = new HashSet<>();
        shapes.forEach(shape -> {
            known.add(shape.id());
            known.addAll(ShapeData.generatedIris(shape));
        });
        Set<String> own = shapes.stream()
                .filter(shape -> !ShapeRegistry.isBuiltIn(shape))
                .map(shape -> namespace(shape.id()))
                .collect(Collectors.toSet());
        List<String> found = new ArrayList<>();
        for (NodeShape stored : stored(dataset, NodeShape_.select().from(Graphs.default_))) {
            String iri = stored.id();
            if (!known.contains(iri) && (orphans == OrphanScope.ALL || own.contains(namespace(iri)))) {
                found.add(iri);
            }
        }
        return found;
    }

    /** Rows, where a dataset may answer null when there are none. */
    static <T> List<T> stored(Dataset dataset, Query<List<T>> query) {
        Object answer = dataset.readQuery(query);
        return answer == null ? List.of() : Internals.read(query, answer);
    }

    private static String namespace(String iri) {
        return iri.substring(0, Math.max(iri.lastIndexOf('/'), iri.lastIndexOf('#')) + 1);
    }

    /** Replaces the shape. Everything it owns goes with it, so a property that is gone from the code is gone here too. */
    private void write(ShapeDefinition shape) {
        Mutation<NodeShape> create = create(shape);
        dataset.deleteQuery(Internals.keepingIncoming(NodeShape_.delete(Ref.of(shape.id()))));
        dataset.createQuery(create);
    }

    /** The query that writes a shape, checked in full: what is stored may only be deleted when this can follow. */
    private static Mutation<NodeShape> create(ShapeDefinition shape) {
        try {
            Mutation<NodeShape> create = NodeShape_.create(
                    ShapeData.complete(shape).shapeHash(ShapeHash.of(shape)).withId(shape.id()));
            create.toJson();
            return create;
        } catch (IllegalArgumentException | UnsupportedOperationException e) {
            throw unstorable(shape, e);
        }
    }

    /** Whether the stored hash is that of the shape. A value that cannot be stored is left for the task of the shape. */
    private static boolean isStored(ShapeDefinition shape, String storedHash) {
        try {
            return ShapeHash.of(shape).equals(storedHash);
        } catch (UnsupportedOperationException | UnknownPrefixException e) {
            throw unstorable(shape, e);
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static RuntimeException unstorable(ShapeDefinition shape, RuntimeException problem) {
        String message = "The shape " + shape.id() + " cannot be stored: " + problem.getMessage();
        return problem instanceof UnsupportedOperationException
                ? new UnsupportedOperationException(message, problem)
                : new IllegalArgumentException(message, problem);
    }

    /** Writes or deletes one shape. */
    public static final class Task implements Runnable {

        private final String shape;
        private final Runnable steps;

        private Task(String shape, Runnable steps) {
            this.shape = shape;
            this.steps = steps;
        }

        /** The IRI of the shape. */
        public String shape() {
            return shape;
        }

        @Override
        public void run() {
            ShapeCatalog.checkNone("A sync of shapes");
            steps.run();
        }

        @Override
        public String toString() {
            return shape;
        }
    }
}
