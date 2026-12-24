package cm.linked.query;

import cm.linked.Ref;
import cm.linked.wire.TriplesModel;
import java.util.Collection;

/** Asks which of several nodes or predicates occur in triples at all. */
public final class TripleTerms implements Query {

    private final TriplesModel query;

    private TripleTerms(TriplesModel query) {
        this.query = query;
    }

    /** Which of these nodes triples point at. */
    public static TripleTerms objects(Ref first, Ref... more) {
        return new TripleTerms(TriplesModel.EMPTY.withObjects(Triples.terms(first, more)));
    }

    /** Which of these nodes triples point at; of none, none. */
    public static TripleTerms objects(Collection<Ref> nodes) {
        return new TripleTerms(TriplesModel.EMPTY.withObjects(Triples.terms(nodes)));
    }

    /** Which of these predicates triples have. */
    public static TripleTerms predicates(Ref first, Ref... more) {
        return new TripleTerms(TriplesModel.EMPTY.withPredicates(Triples.terms(first, more)));
    }

    /** Which of these predicates triples have; of none, none. */
    public static TripleTerms predicates(Collection<Ref> predicates) {
        return new TripleTerms(TriplesModel.EMPTY.withPredicates(Triples.terms(predicates)));
    }

    /** Only in the triples about a node. */
    public TripleTerms forNode(Ref subject) {
        return new TripleTerms(query.withSubject(Triples.term(subject)));
    }

    /** Only in the triples that point at a node; for {@link #predicates}. */
    public TripleTerms toNode(Ref object) {
        if (query.objects() != null) {
            throw new IllegalStateException("The nodes pointed at are what this asks about.");
        }
        return new TripleTerms(query.withObject(Triples.term(object)));
    }

    /** Only in the triples with a predicate; for {@link #objects}. */
    public TripleTerms withPredicate(Ref predicate) {
        if (query.predicates() != null) {
            throw new IllegalStateException("The predicates are what this asks about.");
        }
        return new TripleTerms(query.withPredicate(Triples.term(predicate)));
    }

    /** Only in these graphs, by name. */
    public TripleTerms from(String... graphs) {
        return new TripleTerms(query.withGraphs(Checks.graphs(graphs)));
    }

    @Override
    public String toJson() {
        return query.toJson();
    }

    @Override
    public String toString() {
        return toJson();
    }
}
