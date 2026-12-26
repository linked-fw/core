package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicContainer.dynamicContainer;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Prefix;
import cm.linked.conformance.Cases.DoesNotCompile;
import cm.linked.conformance.ShapeLayer.Hash;
import cm.linked.conformance.ShapeLayer.Result;
import cm.linked.conformance.ShapeLayer.Sync;
import cm.linked.conformance.ShapeLayer.Turtle;
import cm.linked.fixtures.FakeDataset;
import cm.linked.shape.ShapeSync;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;
import org.junit.jupiter.api.function.Executable;

/** Every case of the contract about shapes: what is registered, their Turtle, their hash and their sync. */
class ShapeLayerTest {

    private static final Map<String, Object> ENTRIES = ShapeLayerCases.entries();

    @TestFactory
    Stream<DynamicNode> doesTheSame() {
        Contract.read("shapes.json")
                .get("prefixes")
                .properties()
                .forEach(one -> Prefix.add(one.getKey(), one.getValue().textValue()));
        Map<String, List<JsonNode>> features = Contract.shapeCases().stream()
                .collect(Collectors.groupingBy(
                        one -> one.get("id").textValue().split("/")[0], LinkedHashMap::new, Collectors.toList()));
        return features.entrySet().stream()
                .map(feature -> dynamicContainer(
                        feature.getKey(),
                        feature.getValue().stream()
                                .map(one -> dynamicTest(
                                        one.get("id").textValue() + ": "
                                                + one.get("title").textValue(),
                                        () -> check(one)))));
    }

    @Test
    void hasNoEntryWithoutACase() {
        Set<String> unknown = new TreeSet<>(ENTRIES.keySet());
        Contract.shapeCases().forEach(one -> unknown.remove(one.get("id").textValue()));
        assertEquals(Set.of(), unknown);
    }

    static Map<String, DoesNotCompile> notExpressible() {
        Map<String, DoesNotCompile> found = new LinkedHashMap<>();
        ENTRIES.forEach((id, entry) -> {
            if (entry instanceof DoesNotCompile snippet) {
                found.put(id, snippet);
            }
        });
        return found;
    }

    private static void check(JsonNode one) {
        Object entry = ENTRIES.get(one.get("id").textValue());
        assertNotNull(entry, () -> "Nothing for " + one.get("id"));
        if (entry instanceof Sync sync) {
            checkSync(one, sync);
        } else if (one.has("error")) {
            // That it does not compile is checked by NotExpressibleTest.
            if (!(entry instanceof DoesNotCompile)) {
                refused(() -> ((Turtle) entry).text().get());
            }
        } else if (entry instanceof Result result) {
            assertEquals(
                    one.get("result"),
                    new ObjectMapper().valueToTree(result.value().get()));
        } else if (entry instanceof Turtle turtle) {
            assertTrue(one.has("turtle"));
            assertEquals(one.get("turtle").textValue(), turtle.text().get().orElse(null));
        } else {
            String[] texts = ((Hash) entry).texts().get();
            assertEquals(one.get("canonical").textValue(), texts[0]);
            assertEquals(one.get("hash").textValue(), texts[1]);
        }
    }

    /** Plays a store that answers as the case says, and compares each query it gets. */
    private static void checkSync(JsonNode one, Sync entry) {
        if (one.has("registered")) {
            assertEquals(
                    one.get("registered"),
                    new ObjectMapper()
                            .valueToTree(entry.registered().stream()
                                    .map(shape -> shape.definition().name())
                                    .toList()));
        }
        Store store = new Store();
        ShapeSync sync = ShapeSync.to(store, entry.registry());
        store.expect(one.path("plan"));
        List<ShapeSync.Task> tasks = new ArrayList<>();
        if (one.has("error")) {
            store.failsWith(() -> entry.tasks().apply(sync));
        } else {
            tasks.addAll(entry.tasks().apply(sync));
        }
        store.isDone();
        assertEquals(one.path("tasks").size(), tasks.size(), tasks::toString);
        for (int i = 0; i < tasks.size(); i++) {
            JsonNode task = one.get("tasks").get(i);
            store.expect(task.get("exchanges"));
            if (task.has("rejects")) {
                store.failsWith(tasks.get(i)::run);
            } else {
                assertDoesNotThrow(tasks.get(i)::run);
            }
            store.isDone();
        }
    }

    private static RuntimeException refused(Executable action) {
        RuntimeException refusal = assertThrows(RuntimeException.class, action);
        assertTrue(
                refusal instanceof IllegalArgumentException
                        || refusal instanceof IllegalStateException
                        || refusal instanceof UnsupportedOperationException,
                () -> "Not a deliberate refusal: " + refusal);
        assertTrue(refusal.getMessage().length() > 20, () -> "Says too little: " + refusal.getMessage());
        return refusal;
    }

    private static final class Store extends FakeDataset {

        private final Deque<JsonNode> expected = new ArrayDeque<>();
        private RuntimeException failure;

        Store() {
            super(null);
        }

        void expect(JsonNode exchanges) {
            exchanges.forEach(expected::add);
            failure = null;
        }

        void isDone() {
            assertEquals(List.of(), List.copyOf(expected), "Queries that were not sent");
        }

        /** Checks that a failure of the store comes out as it is, or that the library refuses by itself. */
        void failsWith(Executable action) {
            RuntimeException thrown = assertThrows(RuntimeException.class, action);
            if (failure == null) {
                refused(() -> {
                    throw thrown;
                });
            } else {
                assertSame(failure, thrown);
            }
        }

        @Override
        protected String answer(String json) {
            JsonNode exchange = expected.poll();
            assertNotNull(exchange, () -> "One more query: " + json);
            assertEquals(exchange.get("wire").textValue(), json);
            if (exchange.has("fails")) {
                failure = new java.io.UncheckedIOException(
                        new java.io.IOException(exchange.get("fails").textValue()));
                throw failure;
            }
            JsonNode answer = exchange.path("answer");
            assertNull(failure);
            return answer.isMissingNode() ? null : answer.toString();
        }
    }
}
