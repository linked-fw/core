package cm.linked.storage;

import cm.linked.query.AnswerException;
import cm.linked.query.ConditionalMutation;
import cm.linked.query.Mutation;
import cm.linked.query.Query;
import cm.linked.query.UnresolvedContextException;
import java.lang.System.Logger.Level;
import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.concurrent.locks.ReentrantLock;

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
        /** Nothing has taken effect. */
        ROLLED_BACK,
        /**
         * A part has taken effect: some datasets committed and another refused to, or something was written in a dataset
         * without transactions before the others were rolled back.
         */
        FAILED,
        /**
         * A dataset gave no clear answer to a commit, or one without transactions to a write. It may have taken effect;
         * nothing else has.
         */
        UNKNOWN
    }

    private static final Set<Dataset> WARNED =
            Collections.synchronizedSet(Collections.newSetFromMap(new WeakHashMap<>()));

    /** The datasets that were reached, with the id of the transaction there; {@code null} where there is none. */
    private final Map<Dataset, String> opened = new IdentityHashMap<>();

    /** The same datasets, in the order they were reached. */
    private final List<Dataset> reached = new ArrayList<>();

    /** Those without transactions where something was written, which nothing takes back. */
    private final Set<Dataset> kept = Collections.newSetFromMap(new IdentityHashMap<>());

    /** Those without transactions where something may have been written. */
    private final Set<Dataset> unclear = Collections.newSetFromMap(new IdentityHashMap<>());

    /** A lock and not {@code synchronized}, which would hold on to the carrier of a virtual thread while it waits. */
    private final ReentrantLock lock = new ReentrantLock();

    private volatile State state = State.OPEN;
    private volatile RuntimeException failure;

    /** Whether a commit, or a write in a dataset without transactions, had an outcome that nobody knows. */
    private boolean unknown;

    /** Whether a commit ended it that did not succeed. */
    private boolean commitFailed;

    /** Whether it ended by taking back what could be taken back, so that doing so again changes nothing. */
    private boolean takenBack;

    Transaction() {}

    /** How far it is. */
    public State state() {
        return state;
    }

    /** What ended the transaction: the failure of a query or of a commit. {@code null} when nothing failed. */
    public RuntimeException failedWith() {
        return failure;
    }

    /**
     * Runs a query in the transaction, as {@code query.exec(tx)} does.
     *
     * @throws TransactionEndedException when the transaction has ended
     * @throws UnresolvedContextException when a context of a write has no value; the transaction stays open
     * @throws IllegalStateException for a query that has the id of another transaction
     * @throws UnsupportedOperationException for a query on a graph and a read of triples, which run on their own
     */
    public <R> R exec(Query<R> query) {
        lock.lock();
        try {
            checkOpen("a query cannot run in it");
            if (!query.runsInTransaction()) {
                throw new UnsupportedOperationException(
                        "A query on a graph and a read of triples do not run in a transaction. Send it with exec().");
            }
            if (query.transactionId() != null) {
                throw new IllegalStateException("This query already runs in transaction \"" + query.transactionId()
                        + "\" of a dataset, so it cannot run in this one too.");
            }
            if (query.readsNobody()) {
                return query.exec();
            }
            Dataset dataset = null;
            try {
                dataset = LinkedStorage.datasetInTransaction(query);
                String id = open(dataset);
                return id == null
                        ? execAtOnce(query, dataset)
                        : query.inTransaction(id).exec(dataset);
            } catch (UnresolvedContextException e) {
                // Nothing was sent, so nothing went wrong in a dataset.
                throw e;
            } catch (RuntimeException e) {
                // The dataset does not know what becomes of its transaction. This does.
                RuntimeException problem = mayHaveBeenDone(e) && !unclear.contains(dataset)
                        ? new TransactionEndedException(
                                "No clear answer came to a query of this transaction, so it was rolled back in "
                                        + LinkedStorage.name(dataset) + " and nothing of it stays there: "
                                        + sentence(e),
                                e,
                                false)
                        : e;
                end(problem);
                throw problem;
            } catch (Error e) {
                end(new IllegalStateException(e));
                throw e;
            }
        } finally {
            lock.unlock();
        }
    }

    /** Runs a query where there is no transaction. What it writes stays. */
    private <R> R execAtOnce(Query<R> query, Dataset dataset) {
        boolean write = query instanceof Mutation || query instanceof ConditionalMutation;
        try {
            R result = query.exec(dataset);
            if (write) {
                kept.add(dataset);
            }
            return result;
        } catch (AnswerException e) {
            // It was carried out, and the answer is wrong.
            if (write) {
                kept.add(dataset);
            }
            throw e;
        } catch (RuntimeException e) {
            if (write && mayHaveBeenDone(e)) {
                unclear.add(dataset);
                unknown = true;
            }
            throw e;
        }
    }

    private static boolean mayHaveBeenDone(RuntimeException problem) {
        return problem instanceof WriteFailure write && write.mayHaveBeenDone();
    }

    private void end(RuntimeException problem) {
        failure = problem;
        takeBack(started());
    }

    /** Rolls these back, which is all there is to take back, unless something was written that stays. */
    private void takeBack(List<Dataset> datasets) {
        state = !kept.isEmpty() ? State.FAILED : !unclear.isEmpty() ? State.UNKNOWN : State.ROLLED_BACK;
        takenBack = true;
        rollback(datasets);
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
                            + String.join(", ", LinkedStorage.names(reached))
                            + ". Each has a transaction of its own, and together they are not atomic.");
        }
        opened.put(dataset, id);
        reached.add(dataset);
        return id;
    }

    /**
     * Commits in every dataset that was reached. When one refuses, those that have not committed yet are rolled back, and
     * what it said is thrown.
     *
     * @throws TransactionEndedException when the transaction has ended, also by a query that failed
     * @throws CommitException when it was committed in another dataset before, or when nobody knows whether it was
     *     committed: {@link CommitException#mayHaveBeenDone} tells
     */
    public void commit() {
        lock.lock();
        try {
            checkOpen("it cannot be committed");
            List<Dataset> started = started();
            int done = 0;
            try {
                for (Dataset dataset : started) {
                    if (Thread.currentThread().isInterrupted()) {
                        throw new IllegalStateException(
                                "The thread was interrupted, so the transaction was not committed in "
                                        + LinkedStorage.name(dataset) + ".");
                    }
                    dataset.commit(opened.get(dataset));
                    done++;
                }
                state = State.COMMITTED;
            } catch (RuntimeException e) {
                failure = e;
                commitFailed = true;
                takenBack = done == 0;
                state = done == 0 && kept.isEmpty() ? State.ROLLED_BACK : State.FAILED;
                rollback(started.subList(done, started.size()));
                if (mayHaveBeenDone(e)) {
                    unknown = true;
                    state = done == 0 && kept.isEmpty() ? State.UNKNOWN : State.FAILED;
                    throw new CommitException(
                            "Whether the transaction was committed in " + LinkedStorage.name(started.get(done))
                                    + " is not known: " + sentence(e)
                                    + " Read what it wrote before you do it again."
                                    + (done == 0
                                            ? ""
                                            : " It was committed in "
                                                    + String.join(", ", LinkedStorage.names(started.subList(0, done)))
                                                    + "."),
                            e,
                            true);
                }
                if (done == 0) {
                    throw e;
                }
                throw new CommitException(
                        "The transaction was committed in "
                                + String.join(", ", LinkedStorage.names(started.subList(0, done))) + " and failed in "
                                + LinkedStorage.name(started.get(done)) + ": " + sentence(e)
                                + " The datasets together were not atomic.",
                        e,
                        false);
            }
        } finally {
            lock.unlock();
        }
    }

    /**
     * Rolls back in every dataset that was reached. It does nothing when that was done already, or when nobody knows
     * whether it was committed. What was written in a dataset without transactions stays, and the state is then {@link
     * State#FAILED}.
     *
     * @throws TransactionEndedException when the transaction was committed, also in a part of its datasets
     */
    public void rollback() {
        lock.lock();
        try {
            if (takenBack) {
                return;
            }
            checkOpen("it cannot be rolled back");
            takeBack(started());
        } finally {
            lock.unlock();
        }
    }

    /** Rolls back, unless the transaction has ended. */
    @Override
    public void close() {
        lock.lock();
        try {
            if (state == State.OPEN) {
                rollback();
            }
        } finally {
            lock.unlock();
        }
    }

    /** Commits when the code that ran in it left it open, and says so when a query had failed. */
    void finish() {
        lock.lock();
        try {
            if (state == State.OPEN) {
                commit();
            } else if (failure != null) {
                throw new TransactionEndedException(
                        "The transaction ended when " + (commitFailed ? "its commit" : "a query")
                                + " failed, and its code went on as if it had not."
                                + (state == State.ROLLED_BACK
                                        ? " Nothing it wrote was committed."
                                        : stays().isEmpty() ? "" : " In " + String.join(", and in ", stays()) + ".")
                                + firstError(),
                        failure,
                        unknown);
            }
        } finally {
            lock.unlock();
        }
    }

    private List<Dataset> started() {
        List<Dataset> started = new ArrayList<>(reached);
        started.removeIf(dataset -> opened.get(dataset) == null);
        return started;
    }

    /** Also in a thread that was interrupted, which sends nothing as long as it is. */
    private void rollback(List<Dataset> datasets) {
        boolean interrupted = Thread.interrupted();
        for (Dataset dataset : datasets) {
            try {
                dataset.rollback(opened.get(dataset));
            } catch (RuntimeException e) {
                LinkedStorage.LOG.log(
                        Level.WARNING,
                        "A transaction was not rolled back in " + LinkedStorage.name(dataset)
                                + ", so it expires there: " + e.getMessage());
                if (failure != null && failure != e) {
                    failure.addSuppressed(e);
                }
            }
        }
        if (interrupted) {
            Thread.currentThread().interrupt();
        }
    }

    private void checkOpen(String consequence) {
        if (state != State.OPEN) {
            throw new TransactionEndedException(
                    "This transaction " + how() + ", so " + consequence + "." + firstError(), failure, false);
        }
    }

    /** How it ended, after its name. */
    private String how() {
        if (state == State.COMMITTED) {
            return "was committed";
        } else if (state == State.UNKNOWN && commitFailed) {
            return "may or may not have been committed";
        } else if (state == State.FAILED && !takenBack) {
            return "failed to commit in every dataset";
        }
        return (failure == null
                        ? "was rolled back"
                        : "ended when " + (commitFailed ? "its commit" : "a query") + " failed")
                + (stays().isEmpty() ? "" : ", except in " + String.join(", and in ", stays()));
    }

    /** The datasets without transactions that kept something or may have, each with what is known of it. */
    private List<String> stays() {
        List<String> stays = new ArrayList<>();
        if (!kept.isEmpty()) {
            stays.add(String.join(", ", LinkedStorage.names(kept)) + ", where what it wrote stays");
        }
        if (!unclear.isEmpty()) {
            stays.add(String.join(", ", LinkedStorage.names(unclear)) + ", where what it wrote may have stayed");
        }
        return stays;
    }

    /**
     * What the code of the transaction threw, for the caller. When something may have been written that nobody knows of,
     * the caller has to hear it, whatever the code made of it.
     */
    RuntimeException thrown(RuntimeException problem) {
        lock.lock();
        try {
            return !unknown || mayHaveBeenDone(problem)
                    ? problem
                    : new TransactionEndedException(
                            sentence(problem) + " The outcome of the transaction is not known: it "
                                    + how() + "." + firstError()
                                    + " Read what it wrote before you do it again.",
                            problem,
                            true);
        } finally {
            lock.unlock();
        }
    }

    private String firstError() {
        return failure == null ? "" : " The first error was: " + sentence(failure);
    }

    /** What an exception says, with a full stop. */
    private static String sentence(RuntimeException problem) {
        String said = problem.getMessage() == null ? "" : problem.getMessage().strip();
        if (said.isEmpty()) {
            return problem.getClass().getSimpleName() + ".";
        }
        return said.matches("(?s).*[.!?]") ? said : said + ".";
    }

    /** How far it is. */
    @Override
    public String toString() {
        return "Transaction(" + state() + ")";
    }
}
