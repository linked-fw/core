package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.Encoder;
import cm.linked.wire.SelectModel;
import java.util.Set;

/** Asks how many nodes a select reads. */
@CheckReturnValue
public final class Count extends Query<Long> {

    private final SelectModel query;

    Count(SelectModel query) {
        this.query = Checks.unshared(query);
    }

    /** Counts in these graphs, by name. */
    public Count from(String... graphs) {
        return new Count(query.withGraphs(Checks.graphs(graphs)));
    }

    @Override
    public ShapeDefinition shape() {
        return query.shape();
    }

    @Override
    public Set<QueryFeature> requires() {
        return Features.ofNodes(query, super.requires());
    }

    @Override
    public String transactionId() {
        return query.transactionId();
    }

    @Override
    public String toJson() {
        return Encoder.encodeCount(query);
    }

    @Override
    Count withTransactionId(String id) {
        return new Count(query.withTransactionId(id));
    }

    @Override
    Object send(Dataset dataset) {
        return dataset.readQuery(this);
    }

    @Override
    public boolean readsNobody() {
        return query.target().nullSubject();
    }

    @Override
    Object nobody() {
        return 0L;
    }

    @Override
    Long read(Object answer) {
        return Answers.count(answer);
    }
}
