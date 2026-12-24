package cm.linked.storage;

import cm.linked.query.Query;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeSource;
import java.lang.System.Logger.Level;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.Function;

/**
 * The datasets of an application, and which shapes are kept in which.
 *
 * <pre>{@code
 * LinkedStorage.setDefaultDataset(new RemoteDataset("https://data.example.org"));
 * LinkedStorage.setDatasetForShapes(new RemoteDataset("https://billing.example.org"), Invoice_.SHAPE);
 *
 * Person_.select(p -> p.name).exec();       // asks data.example.org
 * Invoice_.select(i -> i.total).exec();     // asks billing.example.org
 * }</pre>
 *
 * <p>Set the datasets when the application starts. It is safe to change them later, from any thread: a query looks once,
 * when it is executed.
 */
public final class LinkedStorage {

    static final System.Logger LOG = System.getLogger(LinkedStorage.class.getName());

    /** What is set now. It is replaced as a whole, so a query never sees half a change. */
    private record Routes(Dataset main, Map<String, Dataset> byShape) {}

    private static volatile Routes routes = new Routes(null, Map.of());

    /** How many transaction(…) this thread is in. */
    private static final ThreadLocal<Integer> DEPTH = new ThreadLocal<>();

    private LinkedStorage() {}

    /** Whether there is a default dataset. */
    public static boolean isInitialised() {
        return routes.main != null;
    }

    /**
     * Sets the dataset for every shape that has none of its own. It is told to get ready, which this does not wait for;
     * when that fails, the log says so, and so does the first query. {@code null} takes the default away.
     */
    public static synchronized void setDefaultDataset(Dataset dataset) {
        routes = new Routes(dataset, routes.byShape);
        if (dataset != null) {
            Thread thread = new Thread(() -> getReady(dataset), "linked-storage-init");
            thread.setDaemon(true);
            thread.start();
        }
    }

    private static void getReady(Dataset dataset) {
        try {
            dataset.init();
        } catch (RuntimeException e) {
            LOG.log(Level.WARNING, "The default dataset " + name(dataset) + " is not ready: " + e.getMessage());
        }
    }

    /** The dataset for every shape that has none of its own, or {@code null}. */
    public static Dataset getDefaultDataset() {
        return routes.main;
    }

    /** Keeps these shapes, and those that extend them, in a dataset of their own. */
    public static synchronized void setDatasetForShapes(Dataset dataset, ShapeSource... shapes) {
        Objects.requireNonNull(dataset, "The dataset must not be null.");
        Map<String, Dataset> byShape = new LinkedHashMap<>(routes.byShape);
        for (ShapeSource shape : shapes) {
            if (shape.definition().catalog() != null) {
                throw new IllegalArgumentException(
                        "The shape " + shape.definition().id() + " belongs to a catalog. "
                                + "Those are data and always kept in the default dataset.");
            }
            byShape.put(shape.definition().id(), dataset);
        }
        routes = new Routes(routes.main, Collections.unmodifiableMap(byShape));
    }

    /** Takes back what {@link #setDatasetForShapes} set for a shape. */
    public static void unsetDatasetForShape(ShapeSource shape) {
        unsetDatasetForShape(shape.definition().id());
    }

    /** Takes back what {@link #setDatasetForShapes} set for the shape with this IRI. */
    public static synchronized void unsetDatasetForShape(String shapeId) {
        Map<String, Dataset> byShape = new LinkedHashMap<>(routes.byShape);
        byShape.remove(shapeId);
        routes = new Routes(routes.main, Collections.unmodifiableMap(byShape));
    }

    /** Every dataset, each once: the default one first. */
    public static List<Dataset> getDatasets() {
        Routes now = routes;
        List<Dataset> all = new ArrayList<>();
        if (now.main != null) {
            all.add(now.main);
        }
        for (Dataset own : now.byShape.values()) {
            // Two datasets that say they are equal are still two.
            if (all.stream().noneMatch(known -> known == own)) {
                all.add(own);
            }
        }
        return Collections.unmodifiableList(all);
    }

    /**
     * The dataset for a shape: its own, else that of the nearest shape it extends, else the default one. For {@code null},
     * the default one, and for a shape of a {@link cm.linked.shape.ShapeCatalog} too, unless it extends one of the
     * library that has its own.
     *
     * @throws IllegalStateException when there is none
     */
    public static Dataset getDatasetForShapeClass(ShapeSource shape) {
        Routes now = routes;
        for (ShapeDefinition one = shape == null ? null : shape.definition(); one != null; one = one.parent()) {
            // A shape of a catalog may have the IRI of a registered one, and its data is not kept with that.
            Dataset own = one.catalog() == null ? now.byShape.get(one.id()) : null;
            if (own != null) {
                return own;
            }
        }
        if (now.main == null) {
            throw none();
        }
        return now.main;
    }

    /**
     * Starts a transaction, which ends with {@link Transaction#commit} or {@link Transaction#rollback}. Closing it rolls
     * back what was not committed. {@link #transaction} does that by itself.
     *
     * <p>A transaction inside {@link #transaction} is one of its own: it takes effect whatever becomes of the one around
     * it, and the log warns of it.
     */
    public static Transaction begin() {
        if (isInTransaction()) {
            LOG.log(
                    Level.WARNING,
                    "A transaction inside LinkedStorage.transaction(…) is not part of the one around it: what it commits "
                            + "stays when that is rolled back. Pass the outer tx on to have one for both.");
        }
        return new Transaction();
    }

    /**
     * Runs code in a transaction, and commits when it returns. When it throws, or a query of the transaction fails,
     * everything is rolled back. One inside another is a transaction of its own, see {@link #begin}.
     *
     * <pre>{@code
     * LinkedStorage.transaction(tx -> {
     *     Person_.delete(old).exec(tx);
     *     Person_.create(p -> p.name("Moa")).exec(tx);
     * });
     * }</pre>
     *
     * @throws TransactionEndedException when a query failed and the code went on as if it had not
     */
    public static void transaction(Consumer<Transaction> code) {
        transactionGet(tx -> {
            code.accept(tx);
            return null;
        });
    }

    /** As {@link #transaction}, for code that gives something back. */
    public static <T> T transactionGet(Function<Transaction, T> code) {
        Integer around = DEPTH.get();
        try (Transaction transaction = begin()) {
            DEPTH.set(around == null ? 1 : around + 1);
            T result = code.apply(transaction);
            transaction.finish();
            return result;
        } finally {
            if (around == null) {
                DEPTH.remove();
            } else {
                DEPTH.set(around);
            }
        }
    }

    /** Whether this thread runs the code of a {@link #transaction}. */
    public static boolean isInTransaction() {
        return DEPTH.get() != null;
    }

    /** The one dataset that a query of a transaction goes to. */
    static Dataset datasetInTransaction(Query<?> query) {
        if (query.shape() != null) {
            return getDatasetForShapeClass(query.shape());
        }
        List<Dataset> all = getDatasets();
        if (all.isEmpty()) {
            throw none();
        } else if (all.size() > 1) {
            throw new IllegalStateException("A query without a shape runs in one dataset, and LinkedStorage knows "
                    + all.size() + ". Ask through a shape, or send it on its own with exec(dataset).");
        }
        return all.get(0);
    }

    /** What messages call a dataset. */
    static String name(Dataset dataset) {
        String name = dataset.getClass().getSimpleName();
        return name.isEmpty() ? "of " + dataset.getClass().getName() : name;
    }

    private static IllegalStateException none() {
        return new IllegalStateException(
                "There is no dataset to send this to. Set one: LinkedStorage.setDefaultDataset(…).");
    }

    static List<String> names(Iterable<Dataset> datasets) {
        List<String> names = new ArrayList<>();
        datasets.forEach(dataset -> names.add(name(dataset)));
        return names;
    }
}
