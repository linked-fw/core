package cm.linked.ontology;

import cm.linked.graph.GraphContent;
import cm.linked.graph.GraphTargets;
import cm.linked.graph.NamedGraph_;
import cm.linked.graph.OntologyGraph;
import cm.linked.graph.OntologyGraph_;
import cm.linked.graph.OntologySync_;
import cm.linked.graph.RoutedResult;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Linked;
import cm.linked.query.Triple;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.Shape;
import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.sync.GraphSyncs;
import java.lang.System.Logger.Level;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.ServiceLoader;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Writes the data files of ontologies to datasets, so that these know which class is a subclass of which: the files of
 * each package in a graph of their own, which is replaced as a whole when one of them changed. Run it when the application
 * starts. A second run writes nothing.
 *
 * <pre>{@code
 * new OntologyGraphSync().runRouted();             // each ontology where shapes use its terms
 * new OntologyGraphSync().run(dataset);            // every ontology in one dataset
 * }</pre>
 *
 * <p>It needs a {@link TurtleReader}: add the artifact {@code linked-turtle}, or give one with {@link #readBy}.
 *
 * <p>{@link GraphTargets} says which graphs these are. The default graph is refused: no query replaces only the terms of an
 * ontology there.
 *
 * <p>Before the first graph is written, the sync tries once whether the dataset uses these graphs to find the instances of
 * subclasses, and the log warns when it does not. The trial writes a class and an instance with names of their own, and
 * removes them again.
 */
public final class OntologyGraphSync {

    private static final Pattern OF_A_PACKAGE = Pattern.compile("/pkg/[^/]+/graph/ontology$");
    private static final Pattern DOTS = Pattern.compile("^(?:\\.\\.?/)+");
    private static final System.Logger LOG = System.getLogger(OntologyGraphSync.class.getName());

    /** The classes of terms. A dataset that keeps nodes with these keeps ontologies. */
    private static final Set<String> CLASSES_OF_TERMS = Set.of(
            Rdfs.Class,
            Owl.NAMESPACE + "Class",
            Owl.NAMESPACE + "Restriction",
            Rdf.Property,
            Owl.ObjectProperty,
            Owl.DatatypeProperty,
            Owl.NAMESPACE + "AnnotationProperty");

    /** What is to be done; the packages are {@code null} for every one. */
    private record Options(
            Set<String> packages,
            boolean forced,
            boolean orphans,
            boolean keepsMoved,
            boolean tries,
            TurtleReader reader) {

        private boolean covers(String name) {
            return packages == null || packages.contains(name);
        }
    }

    /**
     * What a sync did in one dataset. Packages go by name.
     *
     * @param written the packages whose ontologies were written
     * @param unchanged the packages whose ontologies were the same already. With one shared graph, also those that were
     *     not written because another one is unreadable
     * @param unreadable the packages with a file that cannot be read or is no Turtle. What is stored of them stays, and
     *     the log names the file
     * @param dropped the packages that are not registered any more, whose graph was dropped. With one shared graph, those
     *     that are not in it any more
     * @param target which graphs these are, as {@link GraphTargets#ontologyGraph()} says it
     */
    public record Result(
            List<String> written,
            List<String> unchanged,
            List<String> unreadable,
            List<String> dropped,
            String target) {}

    /**
     * The ontologies of a package.
     *
     * @param info the package
     * @param sources the names of its files
     * @param hash the hash of their texts
     * @param triples what is in each file
     * @param content all of it as N-Triples
     */
    private record Data(
            PackageInfo info, List<String> sources, String hash, List<List<Triple>> triples, String content) {}

    /**
     * What was read of the ontologies.
     *
     * @param packages the packages with data, by name
     * @param unreadable the packages whose data cannot be read
     */
    private record Loaded(TreeMap<String, Data> packages, TreeSet<String> unreadable) {

        private Set<String> names() {
            Set<String> names = new TreeSet<>(packages.keySet());
            names.addAll(unreadable);
            return names;
        }

        private Loaded only(Collection<String> names) {
            Loaded some = new Loaded(new TreeMap<>(packages), new TreeSet<>(unreadable));
            some.packages.keySet().retainAll(names);
            some.unreadable.retainAll(names);
            return some;
        }
    }

    private final Collection<Ontology> ontologies;
    private final ShapeRegistry shapes;
    private final Options options;

    /** A sync of the ontologies and the shapes on the class path. */
    public OntologyGraphSync() {
        this(null, ShapeRegistry.global(), new Options(null, false, false, false, true, null));
    }

    /**
     * A sync of these ontologies.
     *
     * @param ontologies the ontologies; those without data are left out
     * @param shapes the shapes that say where {@link #runRouted} writes them
     */
    public OntologyGraphSync(Collection<Ontology> ontologies, ShapeRegistry shapes) {
        this(
                List.copyOf(ontologies),
                Objects.requireNonNull(shapes, "The shapes must not be null."),
                new Options(null, false, false, false, true, null));
    }

    private OntologyGraphSync(Collection<Ontology> ontologies, ShapeRegistry shapes, Options options) {
        this.ontologies = ontologies;
        this.shapes = shapes;
        this.options = options;
    }

    private OntologyGraphSync with(Options changed) {
        return new OntologyGraphSync(ontologies, shapes, changed);
    }

    /** The registered ontologies are read on every run, as there may be more by then. */
    private Collection<Ontology> ontologies() {
        return ontologies == null ? Ontologies.registered() : ontologies;
    }

    private Map<String, List<Ontology>> withData() {
        return ontologies().stream()
                .filter(one -> !one.files().isEmpty())
                .collect(Collectors.groupingBy(Ontology::packageName, TreeMap::new, Collectors.toList()));
    }

    /**
     * Syncs only these packages. One that has no ontology with data is in no list of the result. One shared graph still
     * holds every package, and then the result names only these.
     *
     * @throws IllegalArgumentException when there is no name
     */
    public OntologyGraphSync packages(String... names) {
        if (names.length == 0) {
            throw new IllegalArgumentException("packages(…) needs a name; leave it out for every package.");
        }
        return with(new Options(
                Set.copyOf(Arrays.asList(names)),
                options.forced,
                options.orphans,
                options.keepsMoved,
                options.tries,
                options.reader));
    }

    /** Also writes what did not change. */
    public OntologyGraphSync forced() {
        return with(new Options(
                options.packages, true, options.orphans, options.keepsMoved, options.tries, options.reader));
    }

    /**
     * Also drops the graph of every package that is not registered here. <b>This deletes data</b>: only for the one
     * application that writes to the dataset, with all its packages on the class path. It does nothing after {@link
     * #packages}, and nothing to one shared graph.
     */
    public OntologyGraphSync dropUnregistered() {
        return with(
                new Options(options.packages, options.forced, true, options.keepsMoved, options.tries, options.reader));
    }

    /**
     * Leaves the graph of a package that is kept elsewhere now in the default dataset, where {@link #runRouted} would
     * drop it, and does not look for such graphs. For a dataset from which other applications read them.
     */
    public OntologyGraphSync keepMoved() {
        return with(
                new Options(options.packages, options.forced, options.orphans, true, options.tries, options.reader));
    }

    /**
     * Does not try whether the dataset uses the ontologies to find the instances of subclasses. For one that is known to,
     * or where nothing else may be written, not even for a moment.
     */
    public OntologyGraphSync withoutTrial() {
        return with(new Options(
                options.packages, options.forced, options.orphans, options.keepsMoved, false, options.reader));
    }

    /** Reads the files with this, instead of what is found on the class path. */
    public OntologyGraphSync readBy(TurtleReader reader) {
        return with(new Options(
                options.packages,
                options.forced,
                options.orphans,
                options.keepsMoved,
                options.tries,
                Objects.requireNonNull(reader, "The reader must not be null.")));
    }

    /**
     * Syncs one dataset. What the dataset throws is passed on, and what was written before that stays.
     *
     * @throws IllegalStateException when there is no {@link TurtleReader}, or {@link #dropUnregistered} would drop every
     *     other package as only the ontology of the library is registered
     * @throws UnsupportedOperationException when the dataset has no queries on graphs, or {@link GraphTargets} says the
     *     default graph
     */
    public Result run(Dataset dataset) {
        Objects.requireNonNull(dataset, "The dataset must not be null.");
        check();
        checkGraphs(dataset);
        return new Run(dataset, load()).run();
    }

    /**
     * Syncs every dataset of {@link LinkedStorage} that should have ontologies, one after the other: see {@link #routes}.
     * A dataset that fails does not stop the others, so look at the result, or let {@link RoutedResult#orThrow} do it.
     * Without a default dataset nothing is written.
     *
     * <p>With a graph for each package, the graph of a package that is kept elsewhere now is dropped in the default
     * dataset. In another dataset it stays, and the log says so.
     *
     * @throws IllegalStateException as {@link #run}
     */
    public RoutedResult<Result> runRouted() {
        check();
        Loaded loaded = load();
        Map<String, List<Dataset>> routes = routes();
        Map<String, List<Dataset>> covered = new TreeMap<>(routes);
        covered.keySet().removeIf(name -> !options.covers(name));
        boolean looks =
                !options.keepsMoved && GraphTargets.current().ontologyGraph().equals(GraphTargets.PACKAGE);
        return GraphSyncs.run(
                dataset -> {
                    List<String> here = loaded.names().stream()
                            .filter(name -> GraphSyncs.isAmong(routes.getOrDefault(name, List.of()), dataset))
                            .toList();
                    if (here.isEmpty()) {
                        return Optional.empty();
                    }
                    checkGraphs(dataset);
                    return Optional.of(new Run(dataset, loaded.only(here)).run());
                },
                looks
                        ? new GraphSyncs.Moved(
                                covered,
                                this::graphOf,
                                dataset -> records(dataset).values().stream()
                                        .map(record -> new GraphSyncs.Stored(
                                                record.id(), record.packageName(), isShared(record)))
                                        .toList(),
                                (dataset, graph) -> dataset.graphQuery(OntologyGraph_.delete(graph)),
                                "ontologies",
                                LOG)
                        : null);
    }

    /**
     * Where {@link #runRouted} syncs, which this does not start: for each package the datasets of its shapes, of the
     * shapes of any package for one of its classes, and of the shapes for classes and properties themselves. Without such
     * shapes, that is the default dataset. Empty when there is no default dataset.
     */
    public Map<String, List<Dataset>> routes() {
        if (LinkedStorage.getDefaultDataset() == null) {
            return Map.of();
        }
        List<ShapeDefinition> all = shapes.all();
        List<Dataset> ofTerms =
                datasets(all.stream().filter(shape -> CLASSES_OF_TERMS.contains(String.valueOf(shape.targetClass()))));
        List<Dataset> always = ofTerms.isEmpty() ? List.of(LinkedStorage.getDefaultDataset()) : ofTerms;
        Map<String, List<Dataset>> routes = new TreeMap<>();
        withData().forEach((name, ontologies) -> {
            List<Dataset> own = datasets(all.stream()
                    .filter(shape -> shape.packageInfo().name().equals(name)
                            || shape.targetClass() != null
                                    && ontologies.stream()
                                            .anyMatch(one -> shape.targetClass().startsWith(one.namespace()))));
            routes.put(
                    name,
                    LinkedStorage.getDatasets().stream()
                            .filter(one -> GraphSyncs.isAmong(always, one) || GraphSyncs.isAmong(own, one))
                            .toList());
        });
        return Collections.unmodifiableMap(routes);
    }

    private static List<Dataset> datasets(Stream<ShapeDefinition> shapes) {
        return shapes.map(LinkedStorage::getDatasetForShapeClass).toList();
    }

    private void check() {
        ShapeCatalog.active().ifPresent(catalog -> {
            throw new IllegalStateException("A sync of ontologies is for what is registered, and this code runs in "
                    + catalog + ". Do it outside withShapeCatalog(…).");
        });
        if (options.orphans
                && ontologies().stream().allMatch(one -> one.packageName().equals(Shape.PACKAGE.name()))) {
            throw new IllegalStateException(
                    "There are no ontologies to sync but that of the library, so dropUnregistered() would drop those of "
                            + "every other package. Is the annotation processor running, and are the ontologies on the "
                            + "class path?");
        }
    }

    private static void checkGraphs(Dataset dataset) {
        if (GraphTargets.current().ontologyGraph().equals(GraphTargets.DEFAULT)) {
            throw new UnsupportedOperationException(
                    "GraphTargets puts the ontologies in the default graph, and no query "
                            + "replaces only the terms of an ontology there. Use '" + GraphTargets.PACKAGE
                            + "' or the IRI of a "
                            + "graph (LINKED_ONTOLOGY_GRAPH).");
        } else if (GraphSyncs.hasNoGraphs(dataset)) {
            throw withoutGraphs(dataset, null);
        }
    }

    private static UnsupportedOperationException withoutGraphs(Dataset dataset, Throwable cause) {
        return new UnsupportedOperationException(
                GraphSyncs.name(dataset)
                        + " has no queries on graphs, so it cannot hold the graphs of ontologies. Keep "
                        + "them in another dataset.",
                cause);
    }

    private String graphOf(String name) {
        return withData().get(name).get(0).packageInfo().ontologyGraph();
    }

    private static boolean isShared(OntologyGraph record) {
        return !record.packageHashes().isEmpty();
    }

    private Loaded load() {
        TurtleReader reader = options.reader == null
                ? find(
                        OntologyGraphSync.class.getClassLoader(),
                        Thread.currentThread().getContextClassLoader())
                : options.reader;
        Loaded loaded = new Loaded(new TreeMap<>(), new TreeSet<>());
        withData().forEach((name, ontologies) -> {
            try {
                loaded.packages.put(name, read(reader, ontologies));
            } catch (UnreadableException e) {
                LOG.log(Level.WARNING, "The ontologies of " + name + " are left as they are stored: " + e.getMessage());
                loaded.unreadable.add(name);
            }
        });
        return loaded;
    }

    /** The first reader that one of the class loaders knows. */
    static TurtleReader find(ClassLoader... loaders) {
        return Stream.of(loaders)
                .filter(Objects::nonNull)
                .flatMap(loader -> ServiceLoader.load(TurtleReader.class, loader).findFirst().stream())
                .findFirst()
                .orElseThrow(() -> new IllegalStateException(
                        "The sync of ontologies needs something that reads Turtle: add the dependency "
                                + "cm.linked:linked-turtle, or give a reader of your own with readBy(…). When all jars are "
                                + "merged into one, the files in META-INF/services must be merged too."));
    }

    /** One package cannot be read; the others can. */
    private static final class UnreadableException extends Exception {

        private static final long serialVersionUID = 1L;

        private UnreadableException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    private static Data read(TurtleReader reader, List<Ontology> ontologies) throws UnreadableException {
        List<String> texts = new ArrayList<>();
        List<String> sources = new ArrayList<>();
        List<List<Triple>> triples = new ArrayList<>();
        for (Ontology ontology : ontologies) {
            List<String> files = load(ontology);
            for (int i = 0; i < files.size(); i++) {
                String source = ontology.files().get(i);
                try {
                    List<Triple> read = reader.read(files.get(i));
                    // Written once on its own, so that what cannot be written is known by its file.
                    NTriples.of(List.of(read));
                    triples.add(read);
                } catch (IllegalArgumentException e) {
                    throw new UnreadableException(
                            "the file " + source + " of the ontology \"" + ontology.name() + "\" is no Turtle that can "
                                    + "be stored: " + e.getMessage(),
                            e);
                }
                texts.add(files.get(i));
                sources.add(DOTS.matcher(source).replaceFirst(""));
            }
        }
        return new Data(
                ontologies.get(0).packageInfo(),
                sources.stream().distinct().toList(),
                GraphSyncs.sha256("linked-ontology-sync/2\n" + String.join("\n", texts)),
                triples,
                NTriples.of(triples));
    }

    private static List<String> load(Ontology ontology) throws UnreadableException {
        try {
            return ontology.load();
        } catch (RuntimeException e) {
            throw new UnreadableException(String.valueOf(e.getMessage()), e);
        }
    }

    /** The records of the graphs with ontologies, by the name of the graph. */
    private static Map<String, OntologyGraph> records(Dataset dataset) {
        Map<String, OntologyGraph> records = new TreeMap<>();
        for (OntologyGraph record : GraphSyncs.stored(
                dataset, OntologyGraph_.select(r -> Linked.fields(r.packageName, r.contentHash, r.packageHashes)))) {
            records.put(record.id(), record);
        }
        return records;
    }

    /** One sync of one dataset. */
    private final class Run {

        private final Dataset dataset;
        private final Loaded loaded;
        private final String target = GraphTargets.current().ontologyGraph();
        private final List<String> written = new ArrayList<>();
        private final List<String> unchanged = new ArrayList<>();
        private final List<String> dropped = new ArrayList<>();

        private Run(Dataset dataset, Loaded loaded) {
            this.dataset = dataset;
            this.loaded = loaded;
        }

        private Result run() {
            Map<String, OntologyGraph> records = records(dataset);
            boolean inDefaultGraph = !GraphSyncs.stored(dataset, OntologySync_.select(r -> r.ontologyHash))
                    .isEmpty();
            if (target.equals(GraphTargets.PACKAGE)) {
                warnOfOthers(records, OntologyGraphSync::isShared, inDefaultGraph);
                packages(records);
            } else {
                warnOfOthers(
                        records,
                        record -> !record.id().equals(target)
                                && (isShared(record)
                                        || record.packageName() != null
                                                && OF_A_PACKAGE
                                                        .matcher(record.id())
                                                        .find()),
                        inDefaultGraph);
                shared(records.get(target));
            }
            return new Result(
                    covered(written), covered(unchanged), covered(loaded.unreadable), List.copyOf(dropped), target);
        }

        private List<String> covered(Collection<String> names) {
            return names.stream().filter(options::covers).toList();
        }

        /** What another setting left is not touched: which of the two is right is not known here. */
        private void warnOfOthers(
                Map<String, OntologyGraph> records, Predicate<OntologyGraph> other, boolean inDefaultGraph) {
            List<String> found = new ArrayList<>(records.values().stream()
                    .filter(other)
                    .map(record -> "<" + record.id() + ">")
                    .toList());
            if (inDefaultGraph) {
                found.add("the default graph");
            }
            if (!found.isEmpty()) {
                LOG.log(
                        Level.WARNING,
                        "The ontologies go to "
                                + (target.equals(GraphTargets.PACKAGE) ? "'" + target + "'" : "<" + target + ">")
                                + " (GraphTargets), and the dataset also has ontologies from another setting in "
                                + String.join(", ", found)
                                + ". They stay as they are. Remove them when the setting changed for good.");
            }
        }

        private void trial() {
            if (options.tries) {
                String warning;
                try {
                    warning = InferenceTrial.warning(dataset);
                } catch (GraphQueryException e) {
                    throw withoutGraphs(dataset, e);
                }
                if (warning != null) {
                    LOG.log(Level.WARNING, warning);
                }
            }
        }

        private void packages(Map<String, OntologyGraph> records) {
            List<String> chosen =
                    loaded.packages.keySet().stream().filter(options::covers).toList();
            for (String name : chosen) {
                OntologyGraph stored = records.get(graphOf(name));
                boolean same = stored != null && loaded.packages.get(name).hash.equals(stored.contentHash());
                (same && !options.forced ? unchanged : written).add(name);
            }
            if (!written.isEmpty()) {
                trial();
            }
            for (String name : written) {
                Data data = loaded.packages.get(name);
                String graph = graphOf(name);
                GraphContent content = GraphContent.nTriples(data.content);
                Runnable replace =
                        () -> dataset.graphQuery(OntologyGraph_.update(graph, record -> record.sources(data.sources))
                                .replaceContent(content)
                                .withContentHash(data.hash));
                Runnable create = () -> dataset.graphQuery(OntologyGraph_.create(
                                graph, record -> record.packageName(name).sources(data.sources))
                        .withContent(content)
                        .withContentHash(data.hash));
                write(graph, records.containsKey(graph), create, replace);
            }
            if (options.orphans && options.packages == null) {
                Set<String> registered =
                        ontologies().stream().map(Ontology::packageName).collect(Collectors.toSet());
                Set<String> gone = new TreeSet<>();
                for (OntologyGraph record : records.values()) {
                    if (record.packageName() != null
                            && !registered.contains(record.packageName())
                            && !isShared(record)) {
                        dataset.graphQuery(OntologyGraph_.delete(record.id()));
                        gone.add(record.packageName());
                    }
                }
                dropped.addAll(gone);
            }
        }

        private void write(String graph, boolean exists, Runnable create, Runnable replace) {
            if (exists) {
                replace.run();
            } else {
                GraphSyncs.createOrReplace(create, replace, () -> dataset.graphQuery(NamedGraph_.delete(graph)));
            }
        }

        /** Every package in one graph. */
        private void shared(OntologyGraph stored) {
            Collection<String> names = loaded.packages.keySet();
            if (!loaded.unreadable.isEmpty()) {
                LOG.log(
                        Level.WARNING,
                        "The graph <" + target + "> is not written: it is replaced as a whole, and would lose the "
                                + "ontologies of " + String.join(", ", loaded.unreadable) + ".");
                unchanged.addAll(names);
                return;
            }
            List<String> hashes = loaded.packages.entrySet().stream()
                    .map(one -> one.getKey() + " " + one.getValue().hash)
                    .toList();
            String hash = GraphSyncs.sha256("linked-ontology-shared/1\n" + String.join("\n", hashes));
            if (!options.forced && stored != null && hash.equals(stored.contentHash())) {
                unchanged.addAll(names);
                return;
            }
            trial();
            GraphContent content = GraphContent.nTriples(NTriples.of(loaded.packages.values().stream()
                    .flatMap(one -> one.triples.stream())
                    .toList()));
            List<String> sources = loaded.packages.entrySet().stream()
                    .flatMap(one -> one.getValue().sources.stream().map(file -> one.getKey() + "/" + file))
                    .toList();
            write(
                    target,
                    stored != null,
                    () -> dataset.graphQuery(OntologyGraph_.create(
                                    target, record -> record.sources(sources).packageHashes(hashes))
                            .withContent(content)
                            .withContentHash(hash)),
                    () -> dataset.graphQuery(OntologyGraph_.update(
                                    target, record -> record.sources(sources).packageHashes(hashes))
                            .replaceContent(content)
                            .withContentHash(hash)));
            written.addAll(names);
            if (stored != null) {
                stored.packageHashes().stream()
                        .map(line -> line.split(" ")[0])
                        .filter(name -> !name.isEmpty() && !names.contains(name))
                        .distinct()
                        .sorted()
                        .forEach(dropped::add);
            }
        }
    }
}
