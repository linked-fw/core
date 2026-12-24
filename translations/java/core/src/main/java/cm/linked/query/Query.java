package cm.linked.query;

/** A finished query, ready to be sent. */
public interface Query {

    /** The query as DSL-JSON. */
    String toJson();

    /**
     * Sends the query.
     *
     * @return what the dataset answers
     */
    default String run(Dataset dataset) {
        return Checks.given(dataset, "The dataset").send(toJson());
    }
}
