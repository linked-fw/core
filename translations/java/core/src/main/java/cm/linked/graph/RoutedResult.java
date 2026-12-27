package cm.linked.graph;

import cm.linked.storage.Dataset;
import cm.linked.sync.GraphSyncs;
import java.util.List;
import java.util.stream.Collectors;

/**
 * What a sync of shapes or ontologies did in all datasets.
 *
 * @param <R> what it says of one dataset
 * @param synced the datasets that were synced
 * @param failed the datasets where that failed, or where a graph could not be dropped
 * @param dropped graphs in the default dataset of packages that are kept elsewhere now
 * @param leftovers such graphs in another dataset. They stay, as another application may read them there
 */
public record RoutedResult<R>(
        List<Synced<R>> synced, List<Failed> failed, List<PackageGraph> dropped, List<PackageGraph> leftovers) {

    /**
     * A dataset and what was done there.
     *
     * @param <R> what the sync says of one dataset
     * @param dataset the dataset
     * @param result what was done
     */
    public record Synced<R>(Dataset dataset, R result) {}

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
                "The sync failed in "
                        + failed.stream()
                                .map(one -> GraphSyncs.name(one.dataset()) + ": "
                                        + one.problem().getMessage())
                                .collect(Collectors.joining("; ")),
                failed.get(0).problem());
        failed.stream().skip(1).forEach(one -> problem.addSuppressed(one.problem()));
        throw problem;
    }
}
