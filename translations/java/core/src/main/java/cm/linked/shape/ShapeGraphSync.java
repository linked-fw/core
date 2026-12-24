package cm.linked.shape;

import cm.linked.Ref;
import cm.linked.graph.GraphContent;
import cm.linked.graph.GraphTargets;
import cm.linked.graph.ShapesGraph;
import cm.linked.graph.ShapesGraph_;
import cm.linked.ontology.Shacl;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Linked;
import cm.linked.query.Query;
import cm.linked.shacl.NodeShape_;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.storage.RemoteDataset;
import cm.linked.wire.Internals;
import java.lang.System.Logger.Level;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Tells datasets which shapes an application has: the shapes of each package in a graph of their own, which is replaced as
 * a whole when one of them changed. Run it when the application starts. A second run writes nothing.
 *
 * <pre>{@code
 * new ShapeGraphSync().runRouted();             // each package where its shapes are kept
 * new ShapeGraphSync().run(dataset);            // every package in one dataset
 * }</pre>
 *
 * <p><b>A package must be loaded as a whole.</b> A shape that this application did not load is gone from the graph after
 * the sync, also when another application still uses it.
 *
 * <p>{@link GraphTargets} says which graphs these are. With the setting for the default graph, and in a dataset that has no
 * graph queries, {@link ShapeSync} writes the shapes one by one instead; that does not work through a data server.
 */
public final class ShapeGraphSync {

    /** Where the shapes of a package come from, as the TypeScript library names the file with them. */
    private static final String SOURCE = "data/shapes.ttl";

    private static final Pattern OF_A_PACKAGE = Pattern.compile("/pkg/[^/]+/graph/shapes$");
    private static final System.Logger LOG = System.getLogger(ShapeGraphSync.class.getName());

    /** What is to be done; the packages are {@code null} for every one. */
    private record Options(
            Set<String> packages,
            String appGraph,
            String appPackage,
            boolean forced,
            boolean orphans,
            boolean keepsMoved) {

        private boolean covers(String name) {
            return packages == null || packages.contains(name);
        }
    }

    /** Whether a graph was changed. */
    public enum Change {
        /** It was made or replaced. */
        WRITTEN,
        /** It was the same already. */
        UNCHANGED,
        /** There is nothing to keep in it, so it was dropped. */
        DROPPED
    }

    /**
     * What a sync did in one dataset. Packages go by name.
     *
     * @param written the packages whose shapes were written
     * @param unchanged the packages whose shapes were the same already
     * @param dropped the packages that are not registered any more, whose shapes were dropped
     * @param cleaned how many shapes an earlier {@link ShapeSync} had left in the default graph, deleted now
     * @param appGraph what became of the graph of {@link ShapeGraphSync#appGraph}
     * @param inDefaultGraph how many shapes {@link ShapeSync} wrote, when it did the work
     * @param target which graphs these are, as {@link GraphTargets#shapeGraph()} says it
     * @param fallback whether {@link ShapeSync} did the work as the dataset has no graph queries
     */
    public record Result(
            List<String> written,
            List<String> unchanged,
            List<String> dropped,
            int cleaned,
            Optional<Change> appGraph,
            OptionalInt inDefaultGraph,
            String target,
            boolean fallback) {}

    /**
     * Where the shapes go when each package follows its shapes.
     *
     * @param packages the datasets of each package: those of its shapes, and that of the shapes of shapes
     * @param appGraph the datasets of the graph of {@link ShapeGraphSync#appGraph}: those of the shapes that own others
     */
    public record Routes(Map<String, List<Dataset>> packages, List<Dataset> appGraph) {}

    /**
     * What a sync did in all datasets.
     *
     * @param synced the datasets that were synced
     * @param failed the datasets where that failed, or where a graph could not be dropped
     * @param dropped graphs in the default dataset of packages that are kept elsewhere now
     * @param leftovers such graphs in another dataset. They stay, as another application may read them there
     */
    public record RoutedResult(
            List<Synced> synced, List<Failed> failed, List<PackageGraph> dropped, List<PackageGraph> leftovers) {

        /**
         * Does nothing when all went well.
         *
         * @throws IllegalStateException when something failed, with the first problem as its cause and the others with it
         */
        public void orThrow() {
            if (failed.isEmpty()) {
                return;
            }
            IllegalStateException problem = new IllegalStateException(
                    "The shapes were not synced in "
                            + failed.stream()
                                    .map(one -> name(one.dataset()) + ": "
                                            + one.problem().getMessage())
                                    .collect(Collectors.joining("; ")),
                    failed.get(0).problem());
            failed.stream().skip(1).forEach(one -> problem.addSuppressed(one.problem()));
            throw problem;
        }
    }

    /**
     * A dataset and what was done there.
     *
     * @param dataset the dataset
     * @param result what was done
     */
    public record Synced(Dataset dataset, Result result) {}

    /**
     * A dataset where the sync stopped. The others went on.
     *
     * @param dataset the dataset
     * @param problem what went wrong
     */
    public record Failed(Dataset dataset, RuntimeException problem) {}

    /**
     * The graph of a package in a dataset.
     *
     * @param dataset the dataset
     * @param packageName the package
     * @param graph the name of the graph
     */
    public record PackageGraph(Dataset dataset, String packageName, String graph) {}

    private final ShapeRegistry registry;
    private final Options options;

    /** The Turtle of each package, which is the same for every dataset. */
    private final Map<String, String> texts = new HashMap<>();

    /** A sync of the shapes on the class path. */
    public ShapeGraphSync() {
        this(ShapeRegistry.global());
    }

    /** A sync of the shapes in a registry. */
    public ShapeGraphSync(ShapeRegistry registry) {
        this(
                Objects.requireNonNull(registry, "The registry must not be null."),
                new Options(null, null, null, false, false, false));
    }

    private ShapeGraphSync(ShapeRegistry registry, Options options) {
        this.registry = registry;
        this.options = options;
    }

    /**
     * Syncs only these packages. With one shared graph, it then holds these and nothing else.
     *
     * @throws IllegalArgumentException when one has no shapes, or there is none
     */
    public ShapeGraphSync packages(String... names) {
        Set<String> chosen = new TreeSet<>(Arrays.asList(names));
        chosen.removeAll(registry.packages());
        if (names.length == 0 || !chosen.isEmpty()) {
            throw new IllegalArgumentException(
                    names.length == 0
                            ? "packages(…) needs a name; leave it out for every package."
                            : "No shapes are registered for " + String.join(", ", chosen) + "; there are for "
                                    + String.join(", ", registry.packages()) + ".");
        }
        return with(Set.copyOf(Arrays.asList(names)), options.forced, options.orphans, options.keepsMoved);
    }

    /**
     * Also keeps the constraints that follow from owned properties, in a graph of the application: they depend on all
     * shapes it has, not on one package. Without this they are not written, except into one shared graph.
     *
     * @param graph the name of the graph, an IRI of your own
     */
    public ShapeGraphSync appGraph(String graph) {
        return new ShapeGraphSync(
                registry,
                new Options(
                        options.packages,
                        Objects.requireNonNull(graph, "The graph must not be null."),
                        null,
                        options.forced,
                        options.orphans,
                        options.keepsMoved));
    }

    /** As {@link #appGraph(String)}, with the name of the package of the application in the record of the graph. */
    public ShapeGraphSync appGraph(String graph, String packageName) {
        return new ShapeGraphSync(
                registry,
                new Options(
                        options.packages,
                        Objects.requireNonNull(graph, "The graph must not be null."),
                        Objects.requireNonNull(packageName, "The package must not be null."),
                        options.forced,
                        options.orphans,
                        options.keepsMoved));
    }

    /** Also writes what did not change. */
    public ShapeGraphSync forced() {
        return with(options.packages, true, options.orphans, options.keepsMoved);
    }

    /**
     * Also drops the graph of every package that is not registered here. <b>This deletes data</b>: only for the one
     * application that writes to the dataset, with all its packages on the class path. It does nothing after {@link
     * #packages}, and nothing in a dataset that does not get every package.
     */
    public ShapeGraphSync dropUnregistered() {
        return with(options.packages, options.forced, true, options.keepsMoved);
    }

    /**
     * Leaves the graph of a package that is kept elsewhere now in the default dataset, where {@link #runRouted} would
     * drop it, and does not look for such graphs. For a dataset from which other applications read them.
     */
    public ShapeGraphSync keepMoved() {
        return with(options.packages, options.forced, options.orphans, true);
    }

    private ShapeGraphSync with(Set<String> packages, boolean forced, boolean orphans, boolean keepsMoved) {
        return new ShapeGraphSync(
                registry, new Options(packages, options.appGraph, options.appPackage, forced, orphans, keepsMoved));
    }

    /**
     * Syncs one dataset. What the dataset throws is passed on, and what was written before that stays.
     *
     * @throws IllegalStateException when a shape that others lead to was not found, or {@link #dropUnregistered} would
     *     drop every other package as only the shapes of the library are registered
     * @throws UnsupportedOperationException when a shape has a path that cannot be written
     */
    public Result run(Dataset dataset) {
        Objects.requireNonNull(dataset, "The dataset must not be null.");
        check();
        // A run of its own: the shapes may be others the next time.
        return new ShapeGraphSync(registry, options).run(dataset, options);
    }

    /**
     * Syncs every dataset of {@link LinkedStorage} that should have shapes, one after the other: see {@link #routes}. A
     * dataset that fails does not stop the others, so look at the result, or let {@link RoutedResult#orThrow} do it.
     *
     * <p>With a graph for each package, the graph of a package that is kept elsewhere now is dropped in the default
     * dataset. In another dataset it stays, and the log says so.
     *
     * @throws IllegalStateException as {@link #run}, or when there is no default dataset
     */
    public RoutedResult runRouted() {
        check();
        return new ShapeGraphSync(registry, options).syncAll();
    }

    private RoutedResult syncAll() {
        Routes routes = routes();
        List<Synced> synced = new ArrayList<>();
        List<Failed> failed = new ArrayList<>();
        List<Dataset> usable = new ArrayList<>();
        for (Dataset dataset : LinkedStorage.getDatasets()) {
            Set<String> members = routes.packages.entrySet().stream()
                    .filter(one -> isAmong(one.getValue(), dataset))
                    .map(Map.Entry::getKey)
                    .collect(Collectors.toSet());
            boolean app = isAmong(routes.appGraph, dataset);
            if (!members.isEmpty() || app) {
                boolean every = options.packages == null && members.size() == routes.packages.size();
                Options here = new Options(
                        every ? null : members.stream().filter(options::covers).collect(Collectors.toSet()),
                        app ? options.appGraph : null,
                        options.appPackage,
                        options.forced,
                        options.orphans,
                        options.keepsMoved);
                try {
                    synced.add(new Synced(dataset, run(dataset, here)));
                } catch (RuntimeException e) {
                    failed.add(new Failed(dataset, e));
                    continue;
                }
            }
            usable.add(dataset);
        }
        List<PackageGraph> dropped = new ArrayList<>();
        List<PackageGraph> leftovers = new ArrayList<>();
        if (!options.keepsMoved && GraphTargets.current().shapeGraph().equals(GraphTargets.PACKAGE)) {
            for (Dataset dataset : usable) {
                try {
                    dropMoved(dataset, routes, dropped, leftovers);
                } catch (RuntimeException e) {
                    failed.add(new Failed(dataset, e));
                }
            }
        }
        if (!leftovers.isEmpty()) {
            LOG.log(
                    Level.WARNING,
                    "These graphs hold the shapes of packages that are kept elsewhere now: "
                            + leftovers.stream()
                                    .map(one -> "<" + one.graph + "> in " + name(one.dataset))
                                    .collect(Collectors.joining(", "))
                            + ". Only those in the default dataset are dropped here. Drop them by hand when no other "
                            + "application reads them.");
        }
        return new RoutedResult(List.copyOf(synced), List.copyOf(failed), List.copyOf(dropped), List.copyOf(leftovers));
    }

    /**
     * Where {@link #runRouted} syncs, which this does not start.
     *
     * @throws IllegalStateException when there is no default dataset
     */
    public Routes routes() {
        List<Dataset> datasets = LinkedStorage.getDatasets();
        List<ShapeDefinition> all = registry.all();
        List<Dataset> ofShapes = datasets(all.stream().filter(shape -> List.of(Shacl.NodeShape, Shacl.PropertyShape)
                .contains(String.valueOf(shape.targetClass()))));
        Map<String, List<Dataset>> packages = new TreeMap<>();
        List<String> owners = new ArrayList<>();
        for (String name : registry.packages()) {
            List<ShapeDefinition> shapes = registry.inPackage(name);
            packages.put(name, inOrder(datasets, datasets(shapes.stream()), ofShapes));
            shapes.stream()
                    .filter(shape -> !ShapeData.generatedIris(shape).isEmpty())
                    .forEach(shape -> owners.add(shape.id()));
        }
        Stream<ShapeDefinition> owning = all.stream()
                .filter(shape -> Stream.iterate(shape, Objects::nonNull, ShapeDefinition::parent)
                        .anyMatch(one -> owners.contains(one.id())));
        return new Routes(
                java.util.Collections.unmodifiableMap(packages), inOrder(datasets, datasets(owning), ofShapes));
    }

    private static List<Dataset> datasets(Stream<ShapeDefinition> shapes) {
        return shapes.map(LinkedStorage::getDatasetForShapeClass).toList();
    }

    private static List<Dataset> inOrder(List<Dataset> datasets, List<Dataset> some, List<Dataset> more) {
        return datasets.stream()
                .filter(one -> isAmong(some, one) || isAmong(more, one))
                .toList();
    }

    private static boolean isAmong(List<Dataset> datasets, Dataset one) {
        return datasets.stream().anyMatch(dataset -> dataset == one);
    }

    /** Looks for the graphs of packages that the routes do not send here. */
    private void dropMoved(Dataset dataset, Routes routes, List<PackageGraph> dropped, List<PackageGraph> leftovers) {
        if (hasNoGraphs(dataset)) {
            return;
        }
        for (ShapesGraph stored : records(dataset).values()) {
            List<Dataset> right = routes.packages.get(stored.packageName());
            if (right == null
                    || isAmong(right, dataset)
                    || !options.covers(stored.packageName())
                    || !stored.packageHashes().isEmpty()
                    || !stored.id().equals(graphOf(stored.packageName()))) {
                continue;
            }
            PackageGraph graph = new PackageGraph(dataset, stored.packageName(), stored.id());
            if (dataset == LinkedStorage.getDefaultDataset()) {
                dataset.graphQuery(ShapesGraph_.delete(stored.id()));
                dropped.add(graph);
            } else {
                leftovers.add(graph);
            }
        }
    }

    private void check() {
        ShapeCatalog.checkNone("A sync of shapes");
        if (registry == ShapeRegistry.global()) {
            registry.checkRelated(registry.all());
        }
        if (options.orphans && registry.all().stream().allMatch(ShapeRegistry::isBuiltIn)) {
            throw new IllegalStateException(
                    "There are no shapes to sync but those of the library, so dropUnregistered() "
                            + "would drop the shapes of every other package. Is the annotation processor running, and are the "
                            + "shapes on the class path?");
        }
    }

    private Result run(Dataset dataset, Options here) {
        String target = GraphTargets.current().shapeGraph();
        if (target.equals(GraphTargets.DEFAULT)) {
            try {
                Map<String, ShapesGraph> records = records(dataset);
                warnOfOthers(target, records, record -> true, 0);
            } catch (RuntimeException e) {
                // A dataset without records has no such graphs. One that is out of order fails below.
            }
            return oneByOne(dataset, here, target, false);
        } else if (hasNoGraphs(dataset)) {
            return oneByOne(dataset, here, target, true);
        }
        Run run = new Run(dataset, here);
        try {
            return target.equals(GraphTargets.PACKAGE) ? run.packages() : run.shared(target);
        } catch (GraphQueryException e) {
            if (run.wrote || !GraphQueryException.UNSUPPORTED.equals(e.code())) {
                throw e;
            }
            return oneByOne(dataset, here, target, true);
        }
    }

    private Result oneByOne(Dataset dataset, Options here, String target, boolean fallback) {
        ShapeSync sync = ShapeSync.to(dataset, registry);
        List<ShapeSync.Task> tasks = (here.forced ? sync.forced() : sync).all();
        tasks.forEach(Runnable::run);
        return new Result(
                List.of(), List.of(), List.of(), 0, Optional.empty(), OptionalInt.of(tasks.size()), target, fallback);
    }

    /** Whether the dataset leaves out queries on graphs, which each dataset can. */
    private static boolean hasNoGraphs(Dataset dataset) {
        try {
            return dataset.getClass().getMethod("graphQuery", Query.class).getDeclaringClass() == Dataset.class;
        } catch (NoSuchMethodException e) {
            throw new IllegalStateException(e);
        }
    }

    private String turtle(String name) {
        return texts.computeIfAbsent(
                name, one -> new ShapeTurtle().writePackage(one, registry).orElseThrow());
    }

    private String graphOf(String name) {
        return registry.inPackage(name).get(0).packageInfo().shapesGraph();
    }

    private List<ShapeDefinition> shapes(Collection<String> packages) {
        return packages.stream()
                .flatMap(name -> registry.inPackage(name).stream())
                .toList();
    }

    private static String hash(String turtle) {
        return ShapeHash.sha256("linked-shape-graph/1\n" + turtle);
    }

    /** The records of the graphs with shapes, by the name of the graph. */
    private static Map<String, ShapesGraph> records(Dataset dataset) {
        Map<String, ShapesGraph> records = new TreeMap<>();
        for (ShapesGraph record : ShapeSync.stored(
                dataset, ShapesGraph_.select(r -> Linked.fields(r.packageName, r.contentHash, r.packageHashes)))) {
            records.put(record.id(), record);
        }
        return records;
    }

    /** Shapes that another setting left are not touched: which of the two is right is not known here. */
    private static void warnOfOthers(
            String target, Map<String, ShapesGraph> records, Predicate<ShapesGraph> other, int inDefaultGraph) {
        List<String> found = new ArrayList<>(records.values().stream()
                .filter(other)
                .map(record -> "<" + record.id() + ">")
                .toList());
        if (inDefaultGraph > 0) {
            found.add(inDefaultGraph + " shapes in the default graph");
        }
        if (!found.isEmpty()) {
            LOG.log(
                    Level.WARNING,
                    "The shapes go to "
                            + (GraphTargets.PACKAGE.equals(target) || GraphTargets.DEFAULT.equals(target)
                                    ? "'" + target + "'"
                                    : "<" + target + ">")
                            + " (GraphTargets), and the dataset also has shapes from another setting: "
                            + String.join(", ", found)
                            + ". They stay as they are. Remove them when the setting changed for good.");
        }
    }

    /** What messages call a dataset. Another class may show in its text what is secret. */
    private static String name(Dataset dataset) {
        return dataset instanceof RemoteDataset
                ? dataset.toString()
                : dataset.getClass().getSimpleName();
    }

    /** One sync into graphs of one dataset. */
    private final class Run {

        private final Dataset dataset;
        private final Options here;
        private final List<String> written = new ArrayList<>();
        private final List<String> unchanged = new ArrayList<>();
        private final List<String> dropped = new ArrayList<>();
        private Change app;
        private boolean wrote;

        private Run(Dataset dataset, Options here) {
            this.dataset = dataset;
            this.here = here;
        }

        private Result result(String target, int cleaned) {
            return new Result(
                    List.copyOf(written),
                    List.copyOf(unchanged),
                    List.copyOf(dropped),
                    cleaned,
                    Optional.ofNullable(app),
                    OptionalInt.empty(),
                    target,
                    false);
        }

        private Result packages() {
            Map<String, ShapesGraph> records = records(dataset);
            warnOfOthers(
                    GraphTargets.PACKAGE,
                    records,
                    record -> !record.packageHashes().isEmpty(),
                    0);
            List<String> registered = registry.packages();
            List<String> chosen = registered.stream().filter(here::covers).toList();
            for (String name : chosen) {
                Change change = write(records, graphOf(name), turtle(name), name, SOURCE);
                (change == Change.WRITTEN ? written : unchanged).add(name);
            }
            if (here.appGraph != null) {
                Optional<String> generated = new ShapeTurtle().writeSingleOwnerConstraints(shapes(registered));
                if (generated.isPresent()) {
                    app = write(records, here.appGraph, generated.get(), here.appPackage, null);
                } else if (records.containsKey(here.appGraph)) {
                    drop(here.appGraph);
                    app = Change.DROPPED;
                } else {
                    app = Change.UNCHANGED;
                }
            }
            // An earlier sync of single shapes wrote them there, and the graphs have them now.
            Set<String> left = new TreeSet<>(
                    ShapeSync.storedHashes(dataset, shapes(chosen)).keySet());
            for (String shape : left) {
                dataset.deleteQuery(Internals.keepingIncoming(NodeShape_.delete(Ref.of(shape))));
            }
            if (here.orphans && here.packages == null) {
                for (ShapesGraph record : records.values()) {
                    if (!record.id().equals(here.appGraph)
                            && record.packageName() != null
                            && !registered.contains(record.packageName())
                            && record.packageHashes().isEmpty()
                            && OF_A_PACKAGE.matcher(record.id()).find()) {
                        drop(record.id());
                        dropped.add(record.packageName());
                    }
                }
            }
            return result(GraphTargets.PACKAGE, left.size());
        }

        private Change write(
                Map<String, ShapesGraph> records, String graph, String turtle, String packageName, String source) {
            String hash = hash(turtle);
            ShapesGraph stored = records.get(graph);
            if (!here.forced && stored != null && hash.equals(stored.contentHash())) {
                return Change.UNCHANGED;
            }
            GraphContent content = GraphContent.turtle(turtle);
            if (stored != null) {
                dataset.graphQuery(
                        ShapesGraph_.update(graph, record -> source == null ? record : record.set("sources", source))
                                .replaceContent(content)
                                .withContentHash(hash));
            } else {
                dataset.graphQuery(ShapesGraph_.create(graph, record -> {
                            var named = packageName == null ? record : record.packageName(packageName);
                            return source == null ? named : named.set("sources", source);
                        })
                        .withContent(content)
                        .withContentHash(hash));
            }
            wrote = true;
            return Change.WRITTEN;
        }

        private void drop(String graph) {
            dataset.graphQuery(ShapesGraph_.delete(graph));
            wrote = true;
        }

        /** Every package in one graph, with the generated constraints last. */
        private Result shared(String graph) {
            Map<String, ShapesGraph> records = records(dataset);
            List<String> registered = registry.packages();
            List<String> chosen = registered.stream().filter(here::covers).toList();
            List<String> texts = new ArrayList<>(
                    chosen.stream().map(ShapeGraphSync.this::turtle).toList());
            List<String> hashes =
                    chosen.stream().map(name -> name + " " + hash(turtle(name))).toList();
            Optional<String> generated = new ShapeTurtle().writeSingleOwnerConstraints(shapes(registered));
            generated.ifPresent(texts::add);
            warnOfOthers(
                    graph,
                    records,
                    record -> !record.id().equals(graph),
                    ShapeSync.storedHashes(dataset, shapes(registered)).size());

            String hash = ShapeHash.sha256("linked-shape-graph-shared/1\n" + String.join("\n", hashes)
                    + generated.map(text -> "\n\n" + hash(text)).orElse(""));
            ShapesGraph stored = records.get(graph);
            boolean same = !here.forced && stored != null && hash.equals(stored.contentHash());
            if (here.appGraph != null) {
                app = same || generated.isEmpty() ? Change.UNCHANGED : Change.WRITTEN;
            }
            if (same) {
                unchanged.addAll(chosen);
                return result(graph, 0);
            }
            GraphContent content = GraphContent.turtle(String.join("\n", texts));
            List<String> sources =
                    chosen.stream().map(name -> name + "/" + SOURCE).toList();
            Runnable replace = () -> dataset.graphQuery(
                    ShapesGraph_.update(graph, record -> record.sources(sources).packageHashes(hashes))
                            .replaceContent(content)
                            .withContentHash(hash));
            Runnable create = () -> dataset.graphQuery(
                    ShapesGraph_.create(graph, record -> record.sources(sources).packageHashes(hashes))
                            .withContent(content)
                            .withContentHash(hash));
            if (stored != null) {
                replace.run();
            } else {
                createOrReplace(graph, create, replace);
            }
            written.addAll(chosen);
            if (stored != null) {
                stored.packageHashes().stream()
                        .map(line -> line.split(" ")[0])
                        .filter(name -> !name.isEmpty() && !chosen.contains(name))
                        .distinct()
                        .sorted()
                        .forEach(dropped::add);
            }
            return result(graph, 0);
        }

        /** The graph may be there after all, with a record that was made since or without one. */
        private void createOrReplace(String graph, Runnable create, Runnable replace) {
            try {
                create.run();
            } catch (GraphQueryException exists) {
                if (!GraphQueryException.EXISTS.equals(exists.code())) {
                    throw exists;
                }
                try {
                    replace.run();
                } catch (GraphQueryException unknown) {
                    if (!GraphQueryException.NOT_REGISTERED.equals(unknown.code())) {
                        throw unknown;
                    }
                    drop(graph);
                    create.run();
                }
            }
        }
    }
}
