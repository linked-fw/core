package cm.linked.ontology;

import cm.linked.Ref;
import cm.linked.graph.GraphContent;
import cm.linked.graph.NamedGraph_;
import cm.linked.graph.OntologyGraph;
import cm.linked.graph.OntologyGraph_;
import cm.linked.query.DynamicShape;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Linked;
import cm.linked.query.Row;
import cm.linked.query.ShapeType;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.RemoteDatasetException;
import cm.linked.sync.GraphSyncs;
import java.lang.ref.WeakReference;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Tries whether a dataset finds the instances of subclasses through the graphs of ontologies, which is what these are
 * for: it writes a class and an instance, asks for them, and removes them again.
 */
final class InferenceTrial {

    private static final String PACKAGE = "@_linked/inference-probe";
    private static final Pattern GRAPH = Pattern.compile("/graph/import/linked-inference-probe-([a-z0-9]+)(?:-data)?$");

    /** How long a trial can take. An older one was cut short and did not clean up. */
    private static final Duration LONGEST = Duration.ofMinutes(5);

    /**
     * A class by what it is a subclass of. It has no target class: with one, a change would touch only a node that has a
     * type.
     */
    private static final ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> CLASS =
            DynamicShape.of(ShapeDefinition.builder(new PackageInfo("@_linked/core"), "ClassAxioms")
                    .notDiscovered()
                    .property(PropertyDefinition.relation("subClassOf")
                            .path(Rdfs.subClassOf)
                            .valueShape(() -> InferenceTrial.CLASS.definition()))
                    .build());

    private static final Datasets TRIED = new Datasets();
    private static final Datasets WARNED = new Datasets();

    /** Datasets that something was done for once. Two that say they are equal are still two. */
    private static final class Datasets {

        private final List<WeakReference<Dataset>> known = new ArrayList<>();

        private synchronized boolean has(Dataset dataset) {
            return known.stream().anyMatch(one -> one.refersTo(dataset));
        }

        /** Whether it was not known before. */
        private synchronized boolean add(Dataset dataset) {
            known.removeIf(one -> one.refersTo(null));
            return !has(dataset) && known.add(new WeakReference<>(dataset));
        }
    }

    private final Dataset dataset;
    private final String token = UUID.randomUUID().toString().replace("-", "").substring(0, 20);

    private InferenceTrial(Dataset dataset) {
        this.dataset = dataset;
    }

    /**
     * Tries a dataset once in the life of this process, and again when that failed.
     *
     * @return what to warn of, or {@code null}. It is said once
     * @throws GraphQueryException when the dataset has no queries on graphs
     */
    static String warning(Dataset dataset) {
        String warning = null;
        if (!TRIED.has(dataset)) {
            try {
                String source = new InferenceTrial(dataset).run();
                TRIED.add(dataset);
                if (source != null) {
                    warning = GraphSyncs.name(dataset) + " finds instances of subclasses through " + source
                            + ", not through the graphs of ontologies. The ontologies are written all the same, but a "
                            + "query on a class misses the instances of its subclasses.";
                }
            } catch (RuntimeException e) {
                if (e instanceof GraphQueryException refused
                        && GraphQueryException.UNSUPPORTED.equals(refused.code())) {
                    throw e;
                }
                warning = "Could not try whether " + GraphSyncs.name(dataset)
                        + " finds instances of subclasses through the graphs of ontologies: " + e.getMessage()
                        + ". The ontologies are written all the same. If it does not, a query on a class misses the "
                        + "instances of its subclasses.";
            }
        }
        return warning != null && WARNED.add(dataset) ? warning : null;
    }

    /** What the dataset finds instances through, or {@code null} when that is the graphs of ontologies. */
    private String run() {
        removeOld();
        String classes = root() + "/graph/import/linked-inference-probe-" + token;
        String instances = classes + "-data";
        boolean changed = false;
        try {
            // The instances are in a graph that does not count for the classes: those have to reach other graphs.
            dataset.graphQuery(OntologyGraph_.create(
                            instances, record -> record.packageName(PACKAGE).feedsHierarchy(false))
                    .withContent(GraphContent.nTriples(triple(term("named"), Rdf.type, term("Named"))
                            + triple(term("default"), Rdf.type, term("Default")))));
            dataset.graphQuery(OntologyGraph_.create(classes, record -> record.packageName(PACKAGE))
                    .withContent(GraphContent.nTriples(triple(term("Named"), Rdfs.subClassOf, Sd.NamedGraph))));
            if (finds("named", instances)) {
                return null;
            }
            changed = true;
            try {
                dataset.updateQuery(CLASS.update(data -> data.add("subClassOf", Ref.of(Sd.NamedGraph)))
                        .forId(term("Default")));
            } catch (RemoteDatasetException refused) {
                // Without a change there is nothing to keep the graphs for.
                changed = refused.mayHaveBeenDone();
                throw refused;
            }
            return finds("default", instances) ? "the default graph only" : "nothing";
        } finally {
            remove(changed, classes, instances);
        }
    }

    private String root() {
        return Stream.of(dataset.dataRoot(), System.getenv("DATA_ROOT"), PackageInfo.DEFAULT_BASE_URI)
                .filter(root -> root != null && !root.isBlank())
                .findFirst()
                .orElseThrow()
                .strip()
                .replaceFirst("/+$", "");
    }

    private String term(String name) {
        return term(token, name);
    }

    private static String term(String token, String name) {
        return LinkedCore.NAMESPACE + "inferenceProbe/" + token + "/" + name;
    }

    private static String triple(String subject, String predicate, String object) {
        return "<" + subject + "> <" + predicate + "> <" + object + "> .\n";
    }

    private boolean finds(String instance, String graph) {
        return NamedGraph_.SHAPE.exists(term(instance)).from(graph).exec(dataset);
    }

    private static void removeClass(Dataset dataset, String token) {
        dataset.updateQuery(CLASS.update(data -> data.remove("subClassOf", Ref.of(Sd.NamedGraph)))
                .forId(term(token, "Default")));
    }

    /** As far as it goes: what stays is found by the next trial, and no problem here hides that of the trial. */
    private void remove(boolean changed, String... graphs) {
        if (changed) {
            try {
                removeClass(dataset, token);
            } catch (RuntimeException e) {
                // The graphs stay, so that the next trial knows of the class too.
                return;
            }
        }
        for (String graph : graphs) {
            try {
                dataset.graphQuery(OntologyGraph_.delete(graph));
            } catch (RuntimeException e) {
                // The next trial removes it.
            }
        }
    }

    /** Removes trials that did not clean up. */
    private void removeOld() {
        try {
            Instant now = Instant.now();
            for (OntologyGraph record :
                    GraphSyncs.stored(dataset, OntologyGraph_.select(r -> Linked.fields(r.packageName, r.modified)))) {
                Matcher name = GRAPH.matcher(record.id());
                if (name.find()
                        && PACKAGE.equals(record.packageName())
                        && (record.modified() == null
                                || record.modified().plus(LONGEST).isBefore(now))) {
                    removeClass(dataset, name.group(1));
                    dataset.graphQuery(OntologyGraph_.delete(record.id()));
                }
            }
        } catch (RuntimeException e) {
            // They do no harm, and the next trial looks again.
        }
    }
}
