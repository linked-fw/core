package cm.linked.query;

import cm.linked.Ref;
import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.TriplesModel;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Stream;

/**
 * Reads triples as they are, without a shape.
 *
 * <pre>{@code
 * Triples.forNode(moa).withPredicate(iri("foaf:knows")).limit(10);
 * }</pre>
 */
public final class Triples extends Query<List<Triple>> {

    private final TriplesModel query;

    private final ShapeDefinition record;

    private Triples(TriplesModel query) {
        this(query, null);
    }

    private Triples(TriplesModel query, ShapeDefinition record) {
        this.query = query;
        this.record = record;
    }

    /** The triples about a node. */
    public static Triples forNode(Ref subject) {
        return new Triples(TriplesModel.EMPTY.withSubject(term(subject)));
    }

    /** The triples that point at a node. */
    public static Triples toNode(Ref object) {
        return new Triples(TriplesModel.EMPTY.withObject(term(object)));
    }

    /** The triples with a predicate, of the graphs that {@link #from} names. */
    public static Triples ofPredicate(Ref predicate) {
        return new Triples(TriplesModel.EMPTY.withPredicate(term(predicate)));
    }

    /** Every triple in a graph whose record has this shape. */
    static Triples ofGraph(String graph, ShapeDefinition record) {
        return new Triples(
                TriplesModel.EMPTY.withGraphs(Checks.graphs(graph)).withRecordClass(record.targetClass()), record);
    }

    /** Only the triples with this predicate. */
    public Triples withPredicate(Ref predicate) {
        return new Triples(query.withPredicate(term(predicate)), record);
    }

    /** Reads from these graphs, by name. */
    public Triples from(String... graphs) {
        if (query.recordClass() != null) {
            throw new IllegalStateException("This reads the content of one graph, so it takes no other graphs.");
        }
        return new Triples(query.withGraphs(Checks.graphs(graphs)));
    }

    /** Reads at most so many triples. */
    public Triples limit(long count) {
        if (count < 1) {
            throw new IllegalArgumentException("The limit of triples must be 1 or more; got " + count + ".");
        }
        return new Triples(query.withLimit(count), record);
    }

    /** Reads one triple, to see whether there is any. */
    public Triples exists() {
        return limit(1);
    }

    /** The shape of the record of the graph that is read; {@code null} for any other read. */
    @Override
    public ShapeDefinition shape() {
        return record;
    }

    @Override
    public Set<QueryFeature> requires() {
        boolean pattern = query.predicate() != null || query.object() != null;
        return pattern ? Set.of(QueryFeature.TRIPLES, QueryFeature.TRIPLES_PATTERN) : Set.of(QueryFeature.TRIPLES);
    }

    @Override
    public String toJson() {
        return query.toJson();
    }

    /** Reads one graph where it is kept; any other read is sent to every dataset, and the answers are joined. */
    @Override
    public List<Triple> exec() {
        if (record != null) {
            return super.exec();
        }
        List<Dataset> all =
                FanOut.datasets(query.graphs() != null, "A read of triples", "reads them all and joins the answers");
        all.forEach(this::checkSupported);
        List<Triple> triples = new ArrayList<>();
        for (Dataset dataset : all) {
            triples.addAll(exec(dataset));
            if (query.limit() != null && triples.size() >= query.limit()) {
                return List.copyOf(triples.subList(0, (int) Math.min(query.limit(), triples.size())));
            }
        }
        return List.copyOf(triples);
    }

    @Override
    CompletableFuture<List<Triple>> startAnywhere() {
        return onAnotherThread(this::exec);
    }

    @Override
    boolean canStart(Dataset dataset) {
        return false;
    }

    @Override
    public boolean runsInTransaction() {
        return false;
    }

    @Override
    Object send(Dataset dataset) {
        return dataset.readQuery(this);
    }

    @Override
    List<Triple> read(Object answer) {
        if (answer instanceof List<?> items) {
            return items.stream().map(Triple::read).toList();
        }
        throw new AnswerException(null, "a list of triples is needed, not " + Answers.kind(answer) + ".");
    }

    static String term(Ref node) {
        return Checks.absoluteIri(Checks.given(node, "The node").id(), "A node of a triple");
    }

    static List<String> terms(Ref first, Ref... more) {
        return Stream.concat(Stream.of(first), Stream.of(more))
                .map(Triples::term)
                .distinct()
                .toList();
    }

    static List<String> terms(Collection<Ref> nodes) {
        return Checks.<Ref>ordered(nodes).stream().map(Triples::term).distinct().toList();
    }
}
