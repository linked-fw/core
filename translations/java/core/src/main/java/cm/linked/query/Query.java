package cm.linked.query;

import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.storage.QueryFeature;
import cm.linked.storage.Transaction;
import cm.linked.wire.ContextValues;
import cm.linked.wire.DebugText;
import cm.linked.wire.Encoder;
import cm.linked.wire.Internals;
import java.lang.System.Logger.Level;
import java.util.EnumSet;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.function.Supplier;

/**
 * A finished query, ready to be sent.
 *
 * <p>{@link #exec()} sends it to the dataset that {@link LinkedStorage} has for its shape and waits for the answer;
 * {@link #execAsync()} does not wait. A query does not change and can be sent any number of times.
 *
 * @param <R> what the answer is read as
 */
public abstract class Query<R> {

    private static final System.Logger LOG = System.getLogger(LinkedStorage.class.getName());

    static {
        Internals.connect(
                query -> ((Mutation<?>) query).model().data(),
                query -> ((Mutation<?>) query).keepingIncoming(),
                (query, answer) -> ((Query<?>) query).read(answer));
    }

    Query() {}

    /** The query as DSL-JSON. */
    public abstract String toJson();

    /** The shape the query is on, which decides where it goes; {@code null} for a query on nodes of any shape. */
    public ShapeDefinition shape() {
        return null;
    }

    /** What a dataset must know to answer the query. */
    public Set<QueryFeature> requires() {
        return transactionId() == null ? Set.of() : Set.of(QueryFeature.TRANSACTIONS);
    }

    /** The transaction the query runs in; {@code null} for none. */
    public String transactionId() {
        return null;
    }

    /** Whether the query can run in a transaction. A read of triples and a query on a graph cannot. */
    public boolean runsInTransaction() {
        return true;
    }

    /**
     * The same query inside a transaction, by the id that a dataset gave it. It is finished: whatever else the query
     * needs comes first. {@link LinkedStorage#transaction} does this by itself.
     *
     * @throws IllegalStateException when it is in another transaction
     * @throws UnsupportedOperationException when it cannot run in one
     */
    public final Query<R> inTransaction(String id) {
        if (id == null || id.isEmpty()) {
            throw new IllegalArgumentException("A transaction id must not be empty.");
        } else if (!runsInTransaction()) {
            throw new UnsupportedOperationException("This query does not run in a transaction.");
        } else if (transactionId() == null) {
            return withTransactionId(DebugText.fixed(id, "The id of a transaction"));
        } else if (!transactionId().equals(id)) {
            throw new IllegalStateException("This query already runs in transaction \"" + transactionId()
                    + "\"; it cannot run in \"" + id + "\" too.");
        }
        return this;
    }

    /**
     * Sends the query to the dataset for its shape, and waits for the answer.
     *
     * @throws AnswerException when the answer does not fit the query
     */
    public R exec() {
        if (readsNobody()) {
            return answerForNobody();
        }
        warnOutsideTransaction();
        return exec(LinkedStorage.getDatasetForShapeClass(shape()));
    }

    /** It is easy to forget the transaction in exec(tx), and the query is then written whatever becomes of the rest. */
    private void warnOutsideTransaction() {
        if (runsInTransaction() && transactionId() == null && LinkedStorage.isInTransaction()) {
            LOG.log(
                    Level.WARNING,
                    "A query with exec() inside LinkedStorage.transaction(…) is not part of the transaction. Use exec(tx), "
                            + "or exec(dataset) when that is what you mean.");
        }
    }

    /**
     * Sends the query to one dataset, and waits for the answer.
     *
     * @throws AnswerException when the answer does not fit the query
     * @throws UnsupportedOperationException when the dataset does not know something the query needs
     */
    public R exec(Dataset dataset) {
        if (readsNobody()) {
            return answerForNobody();
        }
        checkReadable();
        checkSupported(dataset);
        ContextValues contexts = ContextValues.of(this);
        return contexts.run(() -> {
            // The dataset may look up shapes of its own, which have nothing to do with the catalog this runs in.
            Object answer = ShapeCatalog.withShapeCatalog(null, () -> send(dataset));
            return contexts.notReady() ? notReady() : read(answer);
        });
    }

    /** Sends the query as part of a transaction, and waits for the answer. */
    public final R exec(Transaction transaction) {
        return Checks.given(transaction, "The transaction").exec(this);
    }

    /**
     * Sends the query to the dataset for its shape. The answer, or the failure, arrives later. A query that was sent runs to
     * its end, also when the future is cancelled.
     *
     * <p>Everything about the one who asks is looked up now, on this thread: contexts, and the {@code headers} of a {@link
     * cm.linked.storage.RemoteDataset}, which then waits on no thread. For a dataset that answers only by waiting, at most
     * 64 queries of an application run at a time. To use threads of your own, such as virtual ones, run {@link #exec()} on
     * them.
     */
    public final CompletableFuture<R> execAsync() {
        warnOutsideTransaction();
        try {
            return startAnywhere();
        } catch (RuntimeException e) {
            return CompletableFuture.failedFuture(e);
        }
    }

    /** As {@link #execAsync()}, for one dataset. */
    public final CompletableFuture<R> execAsync(Dataset dataset) {
        try {
            return start(dataset);
        } catch (RuntimeException e) {
            return CompletableFuture.failedFuture(e);
        }
    }

    /** What {@link #exec()} does, without waiting for the answer. */
    CompletableFuture<R> startAnywhere() {
        if (readsNobody()) {
            return CompletableFuture.completedFuture(answerForNobody());
        }
        return start(LinkedStorage.getDatasetForShapeClass(shape()));
    }

    /** What {@link #exec(Dataset)} does, without waiting for the answer. */
    final CompletableFuture<R> start(Dataset dataset) {
        if (readsNobody()) {
            return CompletableFuture.completedFuture(answerForNobody());
        }
        Dataset later = Checks.given(dataset, "The dataset").withoutWaiting();
        if (later == null || !canStart(dataset)) {
            return onAnotherThread(() -> exec(dataset));
        }
        checkReadable();
        checkSupported(dataset);
        ContextValues contexts = ContextValues.of(this);
        Object started = contexts.run(() -> ShapeCatalog.withShapeCatalog(null, () -> send(later)));
        if (contexts.notReady()) {
            return CompletableFuture.completedFuture(notReady());
        }
        return started instanceof CompletionStage<?> stage
                ? stage.<R>thenApply(this::read).toCompletableFuture()
                : CompletableFuture.completedFuture(read(started));
    }

    /** Whether the query goes to this dataset as it is, in one request. */
    boolean canStart(Dataset dataset) {
        return true;
    }

    /** The query as DSL-JSON, as {@link #toJson()}. */
    @Override
    public final String toString() {
        return toJson();
    }

    /** The same query with a transaction, for one that can run in it. */
    Query<R> withTransactionId(String id) {
        throw new UnsupportedOperationException();
    }

    /**
     * Whether it reads nobody, as after {@code forId(null)} and {@code forIds(List.of())}. The answer is known then, and
     * the query is sent to no dataset.
     */
    public boolean readsNobody() {
        return false;
    }

    /** What a dataset would answer when the query {@link #readsNobody}. */
    Object nobody() {
        throw new UnsupportedOperationException();
    }

    private R answerForNobody() {
        checkReadable();
        return read(nobody());
    }

    /** Hands the query to the method of the dataset for this kind. */
    abstract Object send(Dataset dataset);

    /** Refuses a query that is wrong, or whose answer could not be read, before it is sent. */
    void checkReadable() {}

    /** Reads the answer. */
    abstract R read(Object answer);

    final void checkSupported(Dataset dataset) {
        Set<QueryFeature> missing = EnumSet.noneOf(QueryFeature.class);
        missing.addAll(requires());
        missing.removeAll(Checks.given(dataset, "The dataset").supports());
        if (!missing.isEmpty()) {
            String names =
                    String.join(", ", missing.stream().map(QueryFeature::key).toList());
            throw new UnsupportedOperationException("This query uses " + names + ", which the dataset it was sent to ("
                    + dataset.getClass().getSimpleName()
                    + ") does not name in supports(). It was not sent, as the answer could be wrong.");
        }
    }

    /** What a read gives that was not sent, as a context has no value. */
    R notReady() {
        return read(null);
    }

    /** Runs the query on another thread, with the contexts of this one. */
    final CompletableFuture<R> onAnotherThread(Supplier<R> call) {
        ContextValues contexts = ContextValues.of(this);
        try {
            // The request or session that a lookup asks about is that of this thread.
            contexts.run(() -> Encoder.filled(this::toJson));
        } catch (UnresolvedContextException | UnsupportedOperationException e) {
            // Not every dataset needs the values. One that does finds the same.
        } catch (RuntimeException e) {
            return CompletableFuture.failedFuture(e);
        }
        return CompletableFuture.supplyAsync(() -> contexts.run(call), Background.THREADS);
    }
}
