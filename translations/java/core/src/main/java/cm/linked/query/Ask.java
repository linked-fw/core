package cm.linked.query;

import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.Encoder;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Target;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;

/** Asks whether a select reads any node. */
@CheckReturnValue
public final class Ask extends Query<Boolean> {

    private final SelectModel query;

    Ask(SelectModel query) {
        this.query = query;
    }

    /** Asks whether a node exists, whatever its shape. With {@code null} it asks for nobody, and the answer is no. */
    public static Ask forNode(NodeReference id) {
        Target target = id == null ? new Target(null, null, true, true) : new Target(Ids.target(id), null, true, false);
        return new Ask(SelectModel.of(null).withTarget(target));
    }

    /** Asks in these graphs, by name. */
    public Ask from(String... graphs) {
        return new Ask(query.withGraphs(Checks.graphs(graphs)));
    }

    @Override
    public ShapeDefinition shape() {
        return query.shape();
    }

    @Override
    public Set<QueryFeature> requires() {
        return Features.of(query, super.requires());
    }

    @Override
    public String transactionId() {
        return query.transactionId();
    }

    @Override
    public String toJson() {
        return Encoder.encodeAsk(query);
    }

    /** Asks the dataset for the shape; without a shape, asks each dataset in turn until one says yes. */
    @Override
    public Boolean exec() {
        if (shape() != null) {
            return super.exec();
        } else if (isOfNobody()) {
            return false;
        }
        List<Dataset> all = FanOut.datasets(false, "An ask without a shape", "asks them in turn until one says yes");
        // A dataset that fails is no dataset without the node, so the failure is passed on.
        return all.stream().anyMatch(this::exec);
    }

    /** Asks one dataset. One that does not know the question is asked for the first node instead. */
    @Override
    public Boolean exec(Dataset dataset) {
        if (Checks.given(dataset, "The dataset").supports().contains(QueryFeature.ASK)) {
            return super.exec(dataset);
        } else if (shape() == null && !isOfNobody()) {
            throw new UnsupportedOperationException("This ask has no shape, and the dataset it was sent to ("
                    + dataset.getClass().getSimpleName() + ") does not name ask in supports(). Ask through a shape.");
        }
        checkSupported(dataset);
        return isOfNobody() ? false : anyRow(ShapeCatalog.withShapeCatalog(null, () -> dataset.readQuery(firstNode())));
    }

    /**
     * Asks each dataset now, as only this thread knows who is asking, and takes the first answer in turn: a yes, or a
     * failure.
     */
    @Override
    CompletableFuture<Boolean> startAnywhere() {
        if (shape() != null) {
            return super.startAnywhere();
        } else if (isOfNobody()) {
            return CompletableFuture.completedFuture(false);
        }
        List<CompletableFuture<Boolean>> asked = new ArrayList<>();
        for (Dataset dataset :
                FanOut.datasets(false, "An ask without a shape", "asks them in turn until one says yes")) {
            asked.add(execAsync(dataset));
        }
        CompletableFuture<Boolean> answer = CompletableFuture.completedFuture(false);
        for (CompletableFuture<Boolean> one : asked) {
            answer = answer.thenCompose(yes -> yes ? CompletableFuture.completedFuture(true) : one);
        }
        return answer;
    }

    @Override
    boolean canStart(Dataset dataset) {
        return dataset.supports().contains(QueryFeature.ASK);
    }

    /** Whether the answer is known without a dataset. */
    private boolean isOfNobody() {
        return query.target().nullSubject();
    }

    /** The select of the first node that the ask is about. */
    private Query<?> firstNode() {
        SelectModel first =
                query.withFields(null).withSort(List.of()).withOffset(null).withLimit(1L);
        return new Select<Row, DynamicShape.Node>(first, null, Row.class);
    }

    private static boolean anyRow(Object answer) {
        if (answer == null) {
            return false;
        } else if (answer instanceof List<?> rows) {
            return !rows.isEmpty();
        } else if (answer instanceof Map) {
            return true;
        }
        throw new AnswerException(null, "a select is answered with rows, not " + Answers.kind(answer) + ".");
    }

    @Override
    Ask withTransactionId(String id) {
        return new Ask(query.withTransactionId(id));
    }

    @Override
    Object send(Dataset dataset) {
        return isOfNobody() ? false : dataset.readQuery(this);
    }

    @Override
    Boolean read(Object answer) {
        return Answers.ask(answer);
    }
}
