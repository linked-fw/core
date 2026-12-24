package cm.linked.sync;

import cm.linked.graph.RoutedResult;
import cm.linked.graph.RoutedResult.Failed;
import cm.linked.graph.RoutedResult.PackageGraph;
import cm.linked.graph.RoutedResult.Synced;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Query;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.storage.RemoteDataset;
import cm.linked.wire.Internals;
import java.lang.System.Logger.Level;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.BiConsumer;
import java.util.function.Function;
import java.util.stream.Collectors;

/** What the syncs of shapes and of ontologies into graphs have in common. The module does not export it. */
public final class GraphSyncs {

    private GraphSyncs() {}

    /**
     * The record of a graph.
     *
     * @param graph the name of the graph
     * @param packageName the package it is of, or {@code null}
     * @param shared whether it holds several packages
     */
    public record Stored(String graph, String packageName, boolean shared) {}

    /**
     * How to find graphs of packages that are kept elsewhere now.
     *
     * @param routes the datasets of each package that was synced
     * @param graphOf the name of the graph of a package
     * @param records reads the records of a dataset
     * @param drop drops a graph
     * @param what what the graphs hold, for the log
     * @param log where to say what stays
     */
    public record Moved(
            Map<String, List<Dataset>> routes,
            Function<String, String> graphOf,
            Function<Dataset, List<Stored>> records,
            BiConsumer<Dataset, String> drop,
            String what,
            System.Logger log) {}

    /** The SHA-256 of a text, in hexadecimal digits. */
    public static String sha256(String text) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Every Java platform has SHA-256.", e);
        }
    }

    /** Whether the dataset leaves out queries on graphs, which each dataset can. */
    public static boolean hasNoGraphs(Dataset dataset) {
        try {
            return dataset.getClass().getMethod("graphQuery", Query.class).getDeclaringClass() == Dataset.class;
        } catch (NoSuchMethodException e) {
            throw new IllegalStateException(e);
        }
    }

    /** What messages call a dataset. Another class may show in its text what is secret. */
    public static String name(Dataset dataset) {
        return dataset instanceof RemoteDataset
                ? dataset.toString()
                : dataset.getClass().getSimpleName();
    }

    /** Rows, where a dataset may answer null when there are none. */
    public static <T> List<T> stored(Dataset dataset, Query<List<T>> query) {
        Object answer = dataset.readQuery(query);
        return answer == null ? List.of() : Internals.read(query, answer);
    }

    /** Whether the dataset is one of these. Two datasets that say they are equal are still two. */
    public static boolean isAmong(List<Dataset> datasets, Dataset one) {
        return datasets.stream().anyMatch(dataset -> dataset == one);
    }

    /** Creates a graph that may be there after all, with a record that was made since or without one. */
    public static void createOrReplace(Runnable create, Runnable replace, Runnable drop) {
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
                drop.run();
                create.run();
            }
        }
    }

    /**
     * Syncs every dataset, one after the other, and then looks for graphs that moved.
     *
     * @param sync syncs one dataset, or gives nothing when nothing goes there
     * @param moved how to find graphs that moved, or {@code null} not to look
     */
    public static <R> RoutedResult<R> run(Function<Dataset, Optional<R>> sync, Moved moved) {
        List<Synced<R>> synced = new ArrayList<>();
        List<Failed> failed = new ArrayList<>();
        List<Dataset> usable = new ArrayList<>();
        for (Dataset dataset : LinkedStorage.getDatasets()) {
            try {
                sync.apply(dataset).ifPresent(result -> synced.add(new Synced<>(dataset, result)));
                usable.add(dataset);
            } catch (RuntimeException e) {
                failed.add(new Failed(dataset, e));
            }
        }
        List<PackageGraph> dropped = new ArrayList<>();
        List<PackageGraph> leftovers = new ArrayList<>();
        if (moved != null) {
            for (Dataset dataset : usable) {
                try {
                    dropMoved(dataset, moved, dropped, leftovers);
                } catch (RuntimeException e) {
                    if (!(e instanceof GraphQueryException refused)
                            || !GraphQueryException.UNSUPPORTED.equals(refused.code())) {
                        failed.add(new Failed(dataset, e));
                    }
                }
            }
        }
        if (!leftovers.isEmpty()) {
            moved.log.log(
                    Level.WARNING,
                    "These graphs hold the " + moved.what + " of packages that are kept elsewhere now: "
                            + leftovers.stream()
                                    .map(one -> "<" + one.graph() + "> in " + name(one.dataset()))
                                    .collect(Collectors.joining(", "))
                            + ". Only those in the default dataset are dropped here. Drop them by hand when no other "
                            + "application reads them.");
        }
        return new RoutedResult<>(
                List.copyOf(synced), List.copyOf(failed), List.copyOf(dropped), List.copyOf(leftovers));
    }

    /** Looks for the graphs of packages that the routes do not send here. */
    private static void dropMoved(
            Dataset dataset, Moved moved, List<PackageGraph> dropped, List<PackageGraph> leftovers) {
        if (hasNoGraphs(dataset)) {
            return;
        }
        for (Stored stored : moved.records.apply(dataset)) {
            List<Dataset> right = stored.packageName() == null ? null : moved.routes.get(stored.packageName());
            if (right == null
                    || isAmong(right, dataset)
                    || stored.shared()
                    || !stored.graph().equals(moved.graphOf.apply(stored.packageName()))) {
                continue;
            }
            PackageGraph graph = new PackageGraph(dataset, stored.packageName(), stored.graph());
            if (dataset == LinkedStorage.getDefaultDataset()) {
                moved.drop.accept(dataset, stored.graph());
                dropped.add(graph);
            } else {
                leftovers.add(graph);
            }
        }
    }
}
