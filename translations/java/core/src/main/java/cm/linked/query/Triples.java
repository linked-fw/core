package cm.linked.query;

import cm.linked.Ref;
import cm.linked.wire.TriplesModel;
import java.util.Collection;
import java.util.List;
import java.util.stream.Stream;

/**
 * Reads triples as they are, without a shape.
 *
 * <pre>{@code
 * Triples.forNode(moa).withPredicate(iri("foaf:knows")).limit(10);
 * }</pre>
 */
public final class Triples implements Query {

    private final TriplesModel query;

    private Triples(TriplesModel query) {
        this.query = query;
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

    /** Every triple in a graph whose record is of this class. Generated graph models offer this as readContent. */
    public static Triples ofGraph(String graph, String recordClass) {
        return new Triples(TriplesModel.EMPTY.withGraphs(Checks.graphs(graph)).withRecordClass(recordClass));
    }

    /** Only the triples with this predicate. */
    public Triples withPredicate(Ref predicate) {
        return new Triples(query.withPredicate(term(predicate)));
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
        return new Triples(query.withLimit(count));
    }

    /** Reads one triple, to see whether there is any. */
    public Triples exists() {
        return limit(1);
    }

    @Override
    public String toJson() {
        return query.toJson();
    }

    @Override
    public String toString() {
        return toJson();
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
