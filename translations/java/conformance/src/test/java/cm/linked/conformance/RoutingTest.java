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
import cm.linked.query.InvalidDataException;
import cm.linked.query.Query;
import cm.linked.query.Row;
import cm.linked.query.Select;
import cm.linked.query.SelectOne;
import cm.linked.query.UnresolvedContextException;
import cm.linked.shape.ShapeSource;
import cm.linked.storage.CommitException;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.storage.QueryFeature;
import cm.linked.storage.Transaction;
import cm.linked.storage.TransactionEndedException;
import cm.linked.storage.WriteFailure;
import cm.linked.wire.ContextValues;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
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
        return Contract.casesOf("routing").stream()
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

    /** A failure that does not say whether a write was done. */
    private static final class Unclear extends IllegalStateException implements WriteFailure {
        private static final long serialVersionUID = 1L;

        private Unclear(String message) {
            super(message);
        }

        @Override
        public boolean mayHaveBeenDone() {
            return true;
        }
    }

    private static final class Run {

        private final JsonNode one;
        private final Map<String, Store> stores = new HashMap<>();
        private final Map<String, Transaction> transactions = new HashMap<>();
        private final Deque<JsonNode> expected = new ArrayDeque<>();

        /** What went wrong in the step before. */
        private RuntimeException failed;

        /** The transactions with a write in a store that has none. */
        private final List<String> warnings = new ArrayList<>();

        private Run(JsonNode one) {
            this.one = one;
            one.get("stores")
                    .fields()
                    .forEachRemaining(
                            store -> stores.put(store.getKey(), new Store(store.getKey(), store.getValue(), expected)));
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
                assertEquals(
                        step.get("state").textValue().toUpperCase(java.util.Locale.ROOT),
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
            RuntimeException before = failed;
            failed = problem;
            JsonNode error = step.get("error");
            assertEquals(
                    error.path("outcomeUnknown").booleanValue(),
                    problem instanceof WriteFailure failure && failure.mayHaveBeenDone(),
                    problem::toString);
            String message = error.get("message").textValue();
            if (message.length() < 25) {
                // What a store or the code of a transaction said is passed on.
                // What says more, as the dataset cannot know the outcome of the transaction, has it as the cause.
                boolean wrapped = problem instanceof CommitException || problem instanceof TransactionEndedException;
                assertEquals(message, (wrapped ? problem.getCause() : problem).getMessage());
            } else if (error.get("name").textValue().equals("TransactionEndedError")) {
                assertInstanceOf(TransactionEndedException.class, problem);
                if (error.has("cause")) {
                    assertSame(before, problem.getCause());
                }
            } else if (error.get("name").textValue().equals("ShapeValidationError")) {
                assertInstanceOf(InvalidDataException.class, problem);
            } else if (error.get("name").textValue().equals("UnresolvedContextError")) {
                assertInstanceOf(UnresolvedContextException.class, problem);
            } else if (step.path("query").asText().equals("delete/none")) {
                assertInstanceOf(IllegalArgumentException.class, problem);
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
                Values.check(step.get("value"), value, "answer");
            }
        }
    }

    /** A store that checks what it is sent against the next entry of a case. */
    private static final class Store implements Dataset {

        private final String name;
        private final Set<QueryFeature> supported;
        private final boolean withGraphs;
        private final Deque<JsonNode> expected;

        private Store(String name, JsonNode store, Deque<JsonNode> expected) {
            this.name = name;
            this.expected = expected;
            this.supported = StreamSupport.stream(store.get("supports").spliterator(), false)
                    .map(key -> new QueryFeature(key.textValue()))
                    .collect(Collectors.toSet());
            this.withGraphs = !store.path("without").toString().contains("graphQuery");
        }

        private Object take(String method, Query<?> query, String transactionId) {
            // A store asks for the JSON of a query before it sends anything, and that can be refused.
            String json = query == null ? null : query.toJson();
            JsonNode next = expected.poll();
            String sent = method + " in " + name;
            if (next == null) {
                throw new AssertionError("Not expected: " + sent);
            }
            assertEquals(
                    next.get("method").textValue() + " in " + next.get("store").textValue(), sent);
            if (query != null) {
                assertEquals(next.get("wire").textValue(), json);
            }
            assertEquals(next.path("txId").textValue(), transactionId);
            if (next.path("outcomeUnknown").booleanValue()) {
                throw new Unclear(next.get("fails").textValue());
            } else if (next.has("fails")) {
                throw new IllegalStateException(next.get("fails").textValue());
            }
            if (next.has("unset")) {
                // A store cannot send a query with a context that has no value: a read is not ready, a write fails.
                if (method.equals("readQuery")) {
                    ContextValues.sayNotReady();
                    return null;
                }
                throw new UnresolvedContextException(next.get("unset").textValue());
            }
            String answer = next.path("answer").toString();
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
