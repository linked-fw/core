package cm.linked.shape;

import cm.linked.Ref;
import cm.linked.ontology.Graphs;
import cm.linked.query.Dataset;
import cm.linked.query.Query;
import cm.linked.shacl.NodeShape_;
import cm.linked.wire.Encoder;
import cm.linked.wire.JsonReader;
import cm.linked.wire.MutationModel;
import cm.linked.wire.SelectModel.NodeId;
import java.util.ArrayList;
import java.util.Collection;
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
        List<ShapeDefinition> shapes = registry.all().stream()
                .filter(shape -> ShapeRegistry.isBuiltIn(shape) || !isOfTheLibrary(shape))
                .toList();
        if (orphans == OrphanScope.ALL && shapes.stream().allMatch(ShapeRegistry::isBuiltIn)) {
            throw new IllegalStateException("There are no shapes to sync but those of the library, so ALL would delete "
                    + "every other stored shape. Is the annotation processor running, and are the shapes on the class "
                    + "path?");
        }
        if (registry == ShapeRegistry.global()) {
            shapes.forEach(this::checkRelated);
        }
        shapes.forEach(this::checkGenerated);
        List<Task> tasks = new ArrayList<>();
        if (forced) {
            shapes.forEach(shape -> tasks.add(new Task(shape.id(), () -> write(shape))));
        } else {
            Map<String, String> stored = storedHashes(shapes);
            // Every hash is computed before anything is written: a shape that cannot be stored stops the sync here.
            for (ShapeDefinition shape : shapes) {
                if (!ShapeHash.of(shape).equals(stored.get(shape.id()))) {
                    tasks.add(new Task(shape.id(), () -> write(shape)));
                }
            }
        }
        if (orphans != OrphanScope.NONE) {
            orphans(shapes).forEach(iri -> tasks.add(new Task(iri, () -> delete(iri, false))));
        }
        return List.copyOf(tasks);
    }

    /**
     * Refuses to sync when a shape that others extend or lead to was not found: then more may be missing, and what is
     * missing would count as an orphan.
     */
    private void checkRelated(ShapeDefinition shape) {
        if (shape.parent() != null) {
            registry.checkFound(shape.parent());
        }
        shape.properties().stream()
                .map(PropertyDefinition::valueShape)
                .filter(Objects::nonNull)
                .forEach(registry::checkFound);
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
        if (isOfTheLibrary(shape)) {
            throw new IllegalArgumentException("The shape " + shape.id() + " belongs to the package of the library; "
                    + "all() writes those that come with it.");
        }
        checkGenerated(shape);
        return new Task(shape.id(), () -> {
            String stored = forced ? null : storedHashes(List.of(shape)).get(shape.id());
            if (!ShapeHash.of(shape).equals(stored)) {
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

    private Map<String, String> storedHashes(List<ShapeDefinition> shapes) {
        List<Ref> iris = shapes.stream().map(shape -> Ref.of(shape.id())).toList();
        Map<String, String> hashes = new HashMap<>();
        for (Map<?, ?> row :
                rows(NodeShape_.select(n -> n.shapeHash).forIds(iris).from(Graphs.default_))) {
            if (row.get("id") instanceof String id && row.get("shapeHash") instanceof String hash) {
                hashes.put(id, hash);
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
        for (Map<?, ?> row : rows(NodeShape_.select().from(Graphs.default_))) {
            if (row.get("id") instanceof String iri
                    && !known.contains(iri)
                    && (orphans == OrphanScope.ALL || own.contains(namespace(iri)))) {
                found.add(iri);
            }
        }
        return found;
    }

    private static String namespace(String iri) {
        return iri.substring(0, Math.max(iri.lastIndexOf('/'), iri.lastIndexOf('#')) + 1);
    }

    private List<Map<?, ?>> rows(Query query) {
        String answer = query.run(dataset);
        if (answer == null || answer.isBlank()) {
            return List.of();
        }
        List<Map<?, ?>> rows = new ArrayList<>();
        if (JsonReader.read(answer) instanceof Collection<?> all) {
            for (Object one : all) {
                if (one instanceof Map<?, ?> row) {
                    rows.add(row);
                }
            }
        }
        return rows;
    }

    /** Replaces the shape. Everything it owns goes with it, so a property that is gone from the code is gone here too. */
    private void write(ShapeDefinition shape) {
        NodeShape_.Data data = ShapeData.complete(shape);
        String hash = ShapeHash.of(shape);
        delete(shape.id(), true);
        NodeShape_.create(data.shapeHash(hash).withId(shape.id())).run(dataset);
    }

    private void delete(String iri, boolean keepIncoming) {
        dataset.send(Encoder.encode(new MutationModel(
                "delete",
                NodeShape_.SHAPE.definition(),
                "ids",
                null,
                null,
                List.of(new NodeId(iri, false)),
                keepIncoming,
                null,
                null)));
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
            steps.run();
        }

        @Override
        public String toString() {
            return shape;
        }
    }
}
