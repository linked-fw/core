package cm.linked.query;

/** Where queries go: anything that takes DSL-JSON and answers it, such as an HTTP endpoint. */
@FunctionalInterface
public interface Dataset {

    /**
     * Sends one query.
     *
     * @param json the query as DSL-JSON
     * @return the answer
     */
    String send(String json);
}
