package cm.linked.storage;

import cm.linked.query.GraphQueryException;
import cm.linked.query.Query;
import cm.linked.wire.JsonReader;
import java.util.Set;

/**
 * Where queries go: a server, a database, or a stand-in for a test. {@link RemoteDataset} is one, and an application can
 * write its own.
 *
 * <p>A dataset gets the finished query, and {@link Query#toJson()} is what a server understands. It answers with plain
 * values, as they are in JSON: a {@link java.util.Map}, a {@link java.util.List}, a {@code String}, a {@code Number}, a
 * {@code Boolean} or {@code null}; {@link #parse} makes them from JSON text. The query then reads the answer, and refuses
 * what does not fit. A dataset that cannot answer throws; it never answers with an empty list instead.
 *
 * <p>Queries can arrive from several threads at once.
 */
public interface Dataset {

    /** Answers a select, a count, an ask or a read of triples. */
    Object readQuery(Query<?> query);

    /** Creates a node, and answers with its id and what was written. */
    Object createQuery(Query<?> query);

    /** Changes nodes, or for an upsert creates one. */
    Object updateQuery(Query<?> query);

    /** Deletes nodes. */
    Object deleteQuery(Query<?> query);

    /** Creates, changes or drops a graph. */
    default Object graphQuery(Query<?> query) {
        throw new GraphQueryException(
                GraphQueryException.UNSUPPORTED, getClass().getSimpleName() + " does not support queries on graphs.");
    }

    /**
     * This dataset for {@link Query#execAsync}, or {@code null} when it has nothing of its own for that. Its query methods
     * are called on the thread that asked. They do not wait, and answer with a {@link java.util.concurrent.CompletionStage}
     * of the answer, or with the answer itself when it is known at once.
     *
     * <p>For a dataset without one, the query runs on another thread, which does not know who is asking. So a dataset that
     * passes queries on to a {@link RemoteDataset} with {@link RemoteDataset.Builder#headers} passes this on too.
     */
    default Dataset withoutWaiting() {
        return null;
    }

    /** What the dataset knows beyond plain queries. A query that needs something else is refused before it is sent. */
    default Set<QueryFeature> supports() {
        return Set.of();
    }

    /**
     * What the IRIs of the data in this dataset start with, such as {@code https://data.acme.example/}, or {@code null}
     * when it does not say: then it is the environment variable {@code DATA_ROOT}, else {@code https://linked.cm/}. The
     * sync of ontologies names the graphs of its trial after it.
     */
    default String dataRoot() {
        return null;
    }

    /** Gets ready. {@link LinkedStorage} calls it before the first query of a transaction, and for the default dataset. */
    default void init() {}

    /**
     * Starts a transaction, for a dataset that supports {@link QueryFeature#TRANSACTIONS}.
     *
     * @return its id, which the queries in it carry
     */
    default String beginTransaction() {
        throw new UnsupportedOperationException(getClass().getSimpleName() + " does not support transactions.");
    }

    /** Makes the writes of a transaction permanent. */
    default void commit(String transactionId) {
        throw new UnsupportedOperationException(getClass().getSimpleName() + " does not support transactions.");
    }

    /** Undoes the writes of a transaction. */
    default void rollback(String transactionId) {
        throw new UnsupportedOperationException(getClass().getSimpleName() + " does not support transactions.");
    }

    /**
     * Reads JSON text into the values that the methods answer with.
     *
     * @throws IllegalArgumentException when the text is no JSON, or is nested deeper than any answer
     */
    static Object parse(String json) {
        return JsonReader.read(json);
    }
}
