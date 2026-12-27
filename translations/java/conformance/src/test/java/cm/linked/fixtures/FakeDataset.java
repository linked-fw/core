package cm.linked.fixtures;

import cm.linked.query.Query;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.function.Function;

/** A dataset that keeps what it is sent and answers with whatever a test says, as JSON text. */
public class FakeDataset implements Dataset {

    /** The JSON of every query, in order. */
    public final List<String> sent = Collections.synchronizedList(new ArrayList<>());

    private final Function<String, String> answers;
    private Set<QueryFeature> supported = Set.of(
            QueryFeature.GROUP_BY,
            QueryFeature.MIN,
            QueryFeature.MAX,
            QueryFeature.SHAPELESS_DELETE,
            QueryFeature.TRIPLES_PATTERN,
            QueryFeature.ASK,
            QueryFeature.TRIPLES,
            QueryFeature.TRIPLES_TERMS,
            QueryFeature.TRANSACTIONS);

    /** Answers by the JSON of the query. */
    public FakeDataset(Function<String, String> answers) {
        this.answers = answers;
    }

    /** Gives one answer to everything. */
    public static FakeDataset answering(String json) {
        return new FakeDataset(query -> json);
    }

    /** Supports only these. */
    public FakeDataset supporting(QueryFeature... features) {
        supported = features.length == 0 ? Set.of() : Set.of(features);
        return this;
    }

    @Override
    public Set<QueryFeature> supports() {
        return supported;
    }

    /** The answer to a query, or {@code null} for none. */
    protected String answer(String json) {
        return answers.apply(json);
    }

    private Object answer(Query<?> query) {
        sent.add(query.toJson());
        String answer = answer(query.toJson());
        return answer == null ? null : Dataset.parse(answer);
    }

    @Override
    public Object readQuery(Query<?> query) {
        return answer(query);
    }

    @Override
    public Object createQuery(Query<?> query) {
        return answer(query);
    }

    @Override
    public Object updateQuery(Query<?> query) {
        return answer(query);
    }

    @Override
    public Object deleteQuery(Query<?> query) {
        return answer(query);
    }

    @Override
    public Object graphQuery(Query<?> query) {
        return answer(query);
    }
}
