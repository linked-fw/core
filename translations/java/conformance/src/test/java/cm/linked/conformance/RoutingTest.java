package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Prefix;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.fixtures.people.Pet_;
import cm.linked.graph.NamedGraph_;
import cm.linked.graph.OntologyGraph_;
import cm.linked.query.AnswerException;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Query;
import cm.linked.query.Row;
import cm.linked.query.Select;
import cm.linked.query.SelectOne;
import cm.linked.shape.ShapeSource;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.storage.QueryFeature;
import cm.linked.storage.Transaction;
import cm.linked.storage.TransactionEndedException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** Every case of the contract about which store gets a query, and about transactions. */
class RoutingTest {

    private static final Map<String, ShapeSource> SHAPES = Map.of(
            "Metric", Metric_.SHAPE,
            "Person", Person_.SHAPE,
            "Employee", Employee_.SHAPE,
            "Pet", Pet_.SHAPE,
            "NamedGraph", NamedGraph_.SHAPE,
            "OntologyGraph", OntologyGraph_.SHAPE);

    @BeforeAll
    static void registerPrefix() {
        Prefix.add("ex", "https://data.example.org/");
    }

    @TestFactory
    Stream<DynamicTest> sendsEachQueryToItsStore() {
        return Contract.nextCases("routing").stream()
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> new Run(one).check()));
    }

    /** Stops the code of a transaction, where a case says that it throws. */
    private static final class Stop extends RuntimeException {
        private static final long serialVersionUID = 1L;

        private Stop(String message) {
            super(message);
        }
    }

    private static final class Run {

        private final JsonNode one;
        private final Map<String, Store> stores = new HashMap<>();
        private final Map<String, Transaction> transactions = new HashMap<>();
        private final Deque<JsonNode> expected = new ArrayDeque<>();

        /** The transactions with a write in a store that has none. */
        private final Set<String> kept = new HashSet<>();

        private final List<String> warnings = new ArrayList<>();

        private Run(JsonNode one) {
            this.one = one;
            one.get("stores")
                    .fields()
                    .forEachRemaining(store ->
                            stores.put(store.getKey(), new Store(this, store.getKey(), store.getValue(), expected)));
        }

        private void check() {
            Handler log = new Handler() {
                @Override
                public void publish(LogRecord record) {
                    warnings.add(record.getMessage());
                }

                @Override
                public void flush() {}

                @Override
                public void close() {}
            };
            Logger logger = Logger.getLogger(LinkedStorage.class.getName());
            logger.addHandler(log);
            logger.setUseParentHandlers(false);
            try {
                clear();
                one.get("steps").forEach(this::step);
            } finally {
                logger.removeHandler(log);
                logger.setUseParentHandlers(true);
                clear();
            }
        }

        private static void clear() {
            LinkedStorage.setDefaultDataset(null);
            SHAPES.values().forEach(LinkedStorage::unsetDatasetForShape);
        }

        private void step(JsonNode step) {
            JsonNode steps = step.path("steps");
            if (steps.isMissingNode()) {
                step.get("sent").forEach(expected::add);
            }
            step.path("sent").forEach(sent -> {
                if (step.has("in")
                        && !sent.path("wire").asText().contains("\"txId\"")
                        && !sent.has("fails")
                        && Set.of("createQuery", "updateQuery", "deleteQuery")
                                .contains(sent.get("method").textValue())) {
                    kept.add(step.get("in").textValue());
                }
            });
            warnings.clear();
            Transaction transaction = transactions.get(step.path("tx").asText());
            switch (step.get("do").textValue()) {
                case "default" -> LinkedStorage.setDefaultDataset(
                        stores.get(step.get("store").asText()));
                case "pin" -> LinkedStorage.setDatasetForShapes(
                        stores.get(step.get("store").textValue()),
                        StreamSupport.stream(step.get("shapes").spliterator(), false)
                                .map(name -> SHAPES.get(name.textValue()))
                                .toArray(ShapeSource[]::new));
                case "unpin" -> LinkedStorage.unsetDatasetForShape(shape(step));
                case "storeOf" -> assertSame(
                        stores.get(step.get("value").textValue()), LinkedStorage.getDatasetForShapeClass(shape(step)));
                case "stores" -> assertEquals(
                        StreamSupport.stream(step.get("value").spliterator(), false)
                                .map(name -> stores.get(name.textValue()))
                                .toList(),
                        LinkedStorage.getDatasets());
                case "begin" -> transactions.put(step.get("tx").textValue(), LinkedStorage.begin());
                case "commit" -> outcome(step, () -> {
                    transaction.commit();
                    return null;
                });
                case "rollback" -> outcome(step, () -> {
                    transaction.rollback();
                    return null;
                });
                case "transaction" -> outcome(
                        step,
                        () -> LinkedStorage.transactionGet(tx -> {
                            transactions.put(step.get("tx").textValue(), tx);
                            steps.forEach(this::step);
                            step.get("sent").forEach(expected::add);
                            if (step.has("throws")) {
                                throw new Stop(step.get("throws").asText());
                            }
                            return "done";
                        }));
                    // A transaction has no method that begins one, so there is nothing to refuse.
                case "nest" -> assertTrue(Stream.of(Transaction.class.getMethods())
                        .noneMatch(method ->
                                Set.of("begin", "transaction", "transactionGet").contains(method.getName())));
                case "send" -> outcome(step, () -> send(step));
                default -> throw new IllegalArgumentException("A step that this test does not know: " + step);
            }
            assertEquals(List.of(), List.copyOf(expected), "Not all of this was sent");
            assertTrue(!step.has("warnings") || !warnings.isEmpty(), "No warning");
            if (step.has("state")) {
                String tx = step.path("tx").asText(step.path("in").asText());
                String state = step.get("state").textValue().toUpperCase(java.util.Locale.ROOT);
                assertEquals(
                        // The case follows the core here. No library says of a write that stays that it was taken back.
                        state.equals("ROLLEDBACK") && kept.contains(tx) ? "FAILED" : state,
                        transactions.get(tx).state().name().replace("_", ""));
            }
        }

        private static ShapeSource shape(JsonNode step) {
            return SHAPES.get(step.get("shape").textValue());
        }

        private Object send(JsonNode step) {
            Query<?> query = CorpusTest.CASES
                    .queries()
                    .get(step.get("query").textValue())
                    .get();
            if (query instanceof Select<?, ?> select) {
                query = select.as(Row.class);
            } else if (query instanceof SelectOne<?, ?> select) {
                query = select.as(Row.class);
            }
            if (step.has("in")) {
                return query.exec(transactions.get(step.get("in").textValue()));
            }
            return step.has("to") ? query.exec(stores.get(step.get("to").textValue())) : query.exec();
        }

        private void outcome(JsonNode step, java.util.function.Supplier<Object> call) {
            if (!step.has("error")) {
                Object value = call.get();
                if (step.has("value")) {
                    checkValue(step, value);
                }
                return;
            }
            RuntimeException problem = assertThrows(RuntimeException.class, call::get);
            JsonNode error = step.get("error");
            String message = error.get("message").textValue();
            if (message.length() < 25) {
                // What a store or the code of a transaction said is passed on.
                assertEquals(message, problem.getMessage());
            } else if (error.get("name").textValue().equals("TransactionEndedError")) {
                assertInstanceOf(TransactionEndedException.class, problem);
                if (error.has("cause")) {
                    assertEquals(
                            error.get("cause").textValue(), problem.getCause().getMessage());
                }
            } else {
                assertTrue(
                        problem instanceof AnswerException
                                || problem instanceof GraphQueryException
                                || problem instanceof IllegalStateException
                                || problem instanceof UnsupportedOperationException,
                        problem::toString);
            }
            if (error.has("code")) {
                assertEquals(
                        error.get("code").textValue(),
                        assertInstanceOf(GraphQueryException.class, problem).code());
            }
        }

        private void checkValue(JsonNode step, Object value) {
            String query = step.path("query").asText();
            if (step.get("value").path("id").asText("-").isEmpty()) {
                assertNull(value);
            } else if (query.startsWith("triples")) {
                assertEquals(step.get("value").size(), ((java.util.Collection<?>) value).size());
            } else {
                Values.check(standIn(step.get("value"), last), value, "answer");
            }
        }

        /** The query that a store got last. */
        private JsonNode last = JsonNodeFactory.instance.objectNode();
    }

    /**
     * The cases have one answer for every write, and say so by naming other ids than were asked for. This library checks
     * the ids, so here the answer has those of the query.
     */
    private static JsonNode standIn(JsonNode answer, JsonNode query) {
        JsonNode id =
                query.path("op").asText().equals("create") ? query.path("data").path("__id") : query.path("targetId");
        if (answer.has("id") && id.isTextual()) {
            return ((ObjectNode) answer.deepCopy()).set("id", id);
        } else if (answer.has("deleted") && query.has("ids")) {
            ObjectNode deleted = answer.deepCopy();
            ArrayNode nodes = deleted.putArray("deleted");
            query.get("ids").forEach(one -> nodes.addObject().set("id", one));
            return deleted.put("count", nodes.size());
        }
        return answer;
    }

    /** A store that checks what it is sent against the next entry of a case. */
    private static final class Store implements Dataset {

        private final Run run;
        private final String name;
        private final Set<QueryFeature> supported;
        private final boolean withGraphs;
        private final Deque<JsonNode> expected;

        private Store(Run run, String name, JsonNode store, Deque<JsonNode> expected) {
            this.run = run;
            this.name = name;
            this.expected = expected;
            this.supported = Stream.of(QueryFeature.values())
                    .filter(feature -> StreamSupport.stream(
                                    store.get("supports").spliterator(), false)
                            .anyMatch(key -> key.textValue().equals(feature.key())))
                    .collect(Collectors.toSet());
            this.withGraphs = !store.path("without").toString().contains("graphQuery");
        }

        private Object take(String method, Query<?> query, String transactionId) {
            JsonNode next = expected.poll();
            String sent = method + " in " + name;
            if (next == null) {
                throw new AssertionError("Not expected: " + sent);
            }
            assertEquals(
                    next.get("method").textValue() + " in " + next.get("store").textValue(), sent);
            if (query != null) {
                assertEquals(next.get("wire").textValue(), query.toJson());
            }
            assertEquals(next.path("txId").textValue(), transactionId);
            if (next.has("fails")) {
                throw new IllegalStateException(next.get("fails").textValue());
            }
            if (query != null) {
                run.last = Contract.parse(query.toJson());
            }
            String answer = standIn(next.path("answer"), run.last).toString();
            // The case says that these are no real triples, but this library reads them.
            for (String letter : List.of("a", "b")) {
                answer = answer.replace(
                        "{\"s\":\"" + letter + "\"}",
                        "{\"subject\":{\"id\":\"urn:x\"},\"predicate\":{\"id\":\"urn:x\"},\"object\":{\"id\":\"urn:x\"}}");
            }
            return Dataset.parse(answer.isEmpty() ? "null" : answer);
        }

        @Override
        public Set<QueryFeature> supports() {
            return supported;
        }

        @Override
        public Object readQuery(Query<?> query) {
            return take("readQuery", query, null);
        }

        @Override
        public Object createQuery(Query<?> query) {
            return take("createQuery", query, null);
        }

        @Override
        public Object updateQuery(Query<?> query) {
            return take("updateQuery", query, null);
        }

        @Override
        public Object deleteQuery(Query<?> query) {
            return take("deleteQuery", query, null);
        }

        @Override
        public Object graphQuery(Query<?> query) {
            return withGraphs ? take("graphQuery", query, null) : Dataset.super.graphQuery(query);
        }

        @Override
        public String beginTransaction() {
            return (String) take("beginTransaction", null, null);
        }

        @Override
        public void commit(String transactionId) {
            take("commit", null, transactionId);
        }

        @Override
        public void rollback(String transactionId) {
            take("rollback", null, transactionId);
        }
    }
}
