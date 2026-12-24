package cm.linked.storage;

import cm.linked.query.Query;
import java.lang.System.Logger.Level;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.WeakHashMap;

/**
 * Queries that take effect together, or not at all: {@code query.exec(tx)}. {@link LinkedStorage#transaction} opens one.
 *
 * <p>Each query goes to the dataset for its shape, and the first one that does starts a transaction there. Datasets do not
 * know of each other, so a transaction over several is atomic in each and not as a whole; the log warns of that. On a
 * dataset without transactions the queries take effect at once, which the log warns of too.
 *
 * <p>A query that fails rolls everything back and ends the transaction. The queries of one transaction run one after the
 * other, also when several threads send them.
 */
public final class Transaction implements AutoCloseable {

    /** How far a transaction is. */
    public enum State {
        /** Queries can run. */
        OPEN,
        /** Everything has taken effect. */
        COMMITTED,
        /** Nothing has taken effect, except in a dataset without transactions. */
        ROLLED_BACK,
        /** Some datasets committed, and another refused to. */
        FAILED,
        /** A dataset did not answer when it was asked to commit: everything has taken effect, or nothing. */
        UNKNOWN
    }

    private static final Set<Dataset> WARNED =
            Collections.synchronizedSet(Collections.newSetFromMap(new WeakHashMap<>()));

    /** The datasets that were reached, with the id of the transaction there; {@code null} where there is none. */
    private final Map<Dataset, String> opened = new LinkedHashMap<>();

    private State state = State.OPEN;
    private RuntimeException failure;

    Transaction() {}

    /** How far it is. */
    public synchronized State state() {
        return state;
    }

    /** What ended the transaction: the failure of a query or of a commit. {@code null} when nothing failed. */
    public synchronized RuntimeException failedWith() {
        return failure;
    }

    /**
     * Runs a query in the transaction, as {@code query.exec(tx)} does.
     *
     * @throws TransactionEndedException when the transaction has ended
     * @throws IllegalStateException for a query that has the id of another transaction
     * @throws UnsupportedOperationException for a query on a graph and a read of triples, which run on their own
     */
    public synchronized <R> R exec(Query<R> query) {
        checkOpen("a query cannot run in it");
        if (!query.runsInTransaction()) {
            throw new UnsupportedOperationException(
                    "A query on a graph and a read of triples do not run in a transaction. Send it with exec().");
        }
        if (query.transactionId() != null) {
            throw new IllegalStateException("This query already runs in transaction \"" + query.transactionId()
                    + "\" of a dataset, so it cannot run in this one too.");
        }
        try {
            Dataset dataset = LinkedStorage.datasetInTransaction(query);
            String id = open(dataset);
            return id == null ? query.exec(dataset) : query.inTransaction(id).exec(dataset);
        } catch (RuntimeException e) {
            failure = e;
            state = State.ROLLED_BACK;
            rollback(started());
            throw e;
        }
    }

    /** The id of the transaction in a dataset, which starts there when it is reached for the first time. */
    private String open(Dataset dataset) {
        if (opened.containsKey(dataset)) {
            return opened.get(dataset);
        }
        String name = LinkedStorage.name(dataset);
        dataset.init();
        String id = null;
        if (dataset.supports().contains(QueryFeature.TRANSACTIONS)) {
            id = dataset.beginTransaction();
            if (id == null || id.isEmpty()) {
                throw new IllegalStateException(name + " started a transaction without an id.");
            }
        } else if (WARNED.add(dataset)) {
            LinkedStorage.LOG.log(
                    Level.WARNING,
                    "The dataset " + name
                            + " does not support transactions, so the queries of one take effect at once, "
                            + "each on its own.");
        }
        if (!opened.isEmpty()) {
            LinkedStorage.LOG.log(
                    Level.WARNING,
                    "This transaction now reaches " + name + " as well as "
                            + String.join(", ", LinkedStorage.names(opened.keySet()))
                            + ". Each has a transaction of its own, and together they are not atomic.");
        }
        opened.put(dataset, id);
        return id;
    }

    /**
     * Commits in every dataset that was reached. When one refuses, those that have not committed yet are rolled back, and
     * what it said is thrown.
     *
     * @throws TransactionEndedException when the transaction has ended, also by a query that failed
     */
    public synchronized void commit() {
        checkOpen("it cannot be committed");
        List<Dataset> started = started();
        int done = 0;
        try {
            for (Dataset dataset : started) {
                dataset.commit(opened.get(dataset));
                done++;
            }
            state = State.COMMITTED;
        } catch (RuntimeException e) {
            failure = e;
            state = done == 0 ? State.ROLLED_BACK : State.FAILED;
            boolean undone = rollback(started.subList(done, started.size()));
            if (e instanceof RemoteDatasetUnreachableException && !undone) {
                state = done == 0 ? State.UNKNOWN : State.FAILED;
                throw new IllegalStateException(
                        "Whether the transaction was committed in " + LinkedStorage.name(started.get(done))
                                + " is not known, as it did not answer: " + e.getMessage()
                                + " Read what it wrote before you do it again."
                                + (done == 0
                                        ? ""
                                        : " It was committed in "
                                                + String.join(", ", LinkedStorage.names(started.subList(0, done)))
                                                + "."),
                        e);
            }
            if (done == 0) {
                throw e;
            }
            throw new IllegalStateException(
                    "The transaction was committed in "
                            + String.join(", ", LinkedStorage.names(started.subList(0, done))) + " and failed in "
                            + LinkedStorage.name(started.get(done)) + ": " + e.getMessage()
                            + " The datasets together were not atomic.",
                    e);
        }
    }

    /**
     * Rolls back in every dataset that was reached. It does nothing when that was done already.
     *
     * @throws TransactionEndedException when the transaction was committed
     */
    public synchronized void rollback() {
        if (state == State.ROLLED_BACK) {
            return;
        }
        checkOpen("it cannot be rolled back");
        state = State.ROLLED_BACK;
        rollback(started());
    }

    /** Rolls back, unless the transaction has ended. */
    @Override
    public synchronized void close() {
        if (state == State.OPEN) {
            rollback();
        }
    }

    /** Commits when the code that ran in it left it open, and says so when a query had failed. */
    synchronized void finish() {
        if (state == State.OPEN) {
            commit();
        } else if (failure != null) {
            throw new TransactionEndedException(
                    "The transaction was rolled back after a query failed, and its code went on as if it had not. "
                            + (opened.containsValue(null)
                                    ? "What it wrote before that in a dataset without transactions stays."
                                    : "Nothing it wrote was committed."),
                    failure);
        }
    }

    private List<Dataset> started() {
        List<Dataset> started = new ArrayList<>(opened.keySet());
        started.removeIf(dataset -> opened.get(dataset) == null);
        return started;
    }

    /** Whether the first of them, which may have been asked to commit, says that it has rolled back. */
    private boolean rollback(List<Dataset> datasets) {
        boolean first = false;
        for (Dataset dataset : datasets) {
            try {
                dataset.rollback(opened.get(dataset));
                first |= dataset == datasets.get(0);
            } catch (RuntimeException e) {
                LinkedStorage.LOG.log(
                        Level.WARNING,
                        "A transaction was not rolled back in " + LinkedStorage.name(dataset)
                                + ", so it expires there: " + e.getMessage());
            }
        }
        return first;
    }

    private void checkOpen(String consequence) {
        if (state != State.OPEN) {
            String how = state == State.COMMITTED
                    ? "was committed"
                    : state == State.UNKNOWN
                            ? "may or may not have been committed"
                            : state == State.FAILED
                                    ? "failed to commit in every dataset"
                                    : failure == null ? "was rolled back" : "was rolled back after a query failed";
            throw new TransactionEndedException("This transaction " + how + ", so " + consequence + ".", failure);
        }
    }

    /** How far it is. */
    @Override
    public String toString() {
        return "Transaction(" + state() + ")";
    }
}
