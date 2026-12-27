package cm.linked.query;

import cm.linked.Ref;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.TriplesModel;
import java.util.Collection;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CompletableFuture;

/** Asks which of several nodes or predicates occur in triples at all. They come back in the order they were given. */
public final class TripleTerms extends Query<Set<Ref>> {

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
    public Set<QueryFeature> requires() {
        return Set.of(QueryFeature.TRIPLES_TERMS, QueryFeature.TRIPLES_PATTERN);
    }

    @Override
    public String toJson() {
        return query.toJson();
    }

    /** Asks every dataset, until all of the terms are found. */
    @Override
    public Set<Ref> exec() {
        List<Dataset> all =
                FanOut.datasets(query.graphs() != null, "A read of terms", "asks each until all terms are found");
        all.forEach(this::checkSupported);
        Set<Ref> found = new HashSet<>();
        for (Dataset dataset : all) {
            if (found.size() < terms().size()) {
                found.addAll(exec(dataset));
            }
        }
        return inOrder(found);
    }

    /** Asks one dataset. Of no terms none occur, so then nothing is sent. */
    @Override
    public Set<Ref> exec(Dataset dataset) {
        return terms().isEmpty() ? Set.of() : super.exec(dataset);
    }

    @Override
    CompletableFuture<Set<Ref>> startAnywhere() {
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
    Set<Ref> read(Object answer) {
        if (!(answer instanceof List<?> items)) {
            throw new AnswerException(null, "a list of ids is needed, not " + Answers.kind(answer) + ".");
        }
        Set<Ref> found = new HashSet<>();
        for (Object item : items) {
            if (!(item instanceof String id)) {
                throw new AnswerException(null, "a list of ids is needed, and it holds " + Answers.kind(item) + ".");
            }
            found.add(Ref.of(id));
        }
        return inOrder(found);
    }

    private List<String> terms() {
        return query.objects() == null ? query.predicates() : query.objects();
    }

    /** The terms that were found, without any that nobody asked for. */
    private Set<Ref> inOrder(Set<Ref> found) {
        Set<Ref> ordered = new LinkedHashSet<>();
        for (String term : terms()) {
            if (found.contains(Ref.of(term))) {
                ordered.add(Ref.of(term));
            }
        }
        return Collections.unmodifiableSet(ordered);
    }
}
