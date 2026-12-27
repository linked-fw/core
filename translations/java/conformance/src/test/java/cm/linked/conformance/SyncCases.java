package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import cm.linked.graph.RoutedResult;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Query;
import cm.linked.storage.Dataset;
import cm.linked.storage.QueryFeature;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.BiConsumer;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

/** What the cases of the syncs of shapes and of ontologies have in common. */
final class SyncCases {

    /** The random part of the names in a trial, which a case writes as {@code {token}}. */
    private static final Pattern TOKEN = Pattern.compile("(?:linked-inference-probe-|inferenceProbe/)([a-z0-9]{8,})");

    private SyncCases() {}

    static Stream<String> texts(JsonNode list) {
        return StreamSupport.stream(list.spliterator(), false).map(JsonNode::asText);
    }

    static List<String> names(List<Dataset> stores) {
        return stores.stream().map(Object::toString).toList();
    }

    /** The stores of a case, by name. */
    static Map<String, Store> stores(JsonNode one, Deque<JsonNode> expected) {
        Map<String, Store> stores = new TreeMap<>();
        one.get("stores").fields().forEachRemaining(entry -> {
            String root = entry.getValue().path("dataRoot").textValue();
            stores.put(
                    entry.getKey(),
                    entry.getValue().path("graphQueries").asText().equals("missing")
                            ? new Store(entry.getKey(), root, expected)
                            : new GraphStore(entry.getKey(), root, expected));
        });
        return stores;
    }

    static <R> void checkRouted(JsonNode expected, RoutedResult<R> result, BiConsumer<JsonNode, R> check) {
        assertEquals(expected.get("targets").size(), result.synced().size());
        for (int i = 0; i < result.synced().size(); i++) {
            JsonNode target = expected.get("targets").get(i);
            RoutedResult.Synced<R> synced = result.synced().get(i);
            assertEquals(target.get("dataset").textValue(), "Store \"" + synced.dataset() + "\"");
            check.accept(target.get("result"), synced.result());
        }
        checkGraphs(expected.get("pruned"), result.dropped());
        checkGraphs(expected.get("leftovers"), result.leftovers());
        assertEquals(expected.get("failed").size(), result.failed().size());
        for (int i = 0; i < result.failed().size(); i++) {
            assertEquals(
                    expected.get("failed").get(i).get("dataset").textValue(),
                    "Store \"" + result.failed().get(i).dataset() + "\"");
        }
        if (result.failed().isEmpty()) {
            result.orThrow();
        } else {
            assertThrows(IllegalStateException.class, result::orThrow);
        }
    }

    private static void checkGraphs(JsonNode expected, List<RoutedResult.PackageGraph> graphs) {
        assertEquals(expected.size(), graphs.size());
        for (int i = 0; i < graphs.size(); i++) {
            assertEquals(
                    expected.get(i).get("dataset").textValue(),
                    "Store \"" + graphs.get(i).dataset() + "\"");
            assertEquals(
                    expected.get(i).get("package").textValue(), graphs.get(i).packageName());
            assertEquals(expected.get(i).get("graph").textValue(), graphs.get(i).graph());
        }
    }

    /** What the class logs while the code runs. */
    static List<String> warnings(Class<?> type, Runnable code) {
        List<String> warnings = new ArrayList<>();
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
        Logger logger = Logger.getLogger(type.getName());
        logger.addHandler(log);
        logger.setUseParentHandlers(false);
        try {
            code.run();
        } finally {
            logger.removeHandler(log);
            logger.setUseParentHandlers(true);
        }
        return warnings;
    }

    /** A store that checks what it is sent against the next entry of a case. It leaves out queries on graphs. */
    static class Store implements Dataset {

        private final String name;
        private final String dataRoot;
        private final Deque<JsonNode> expected;

        private Store(String name, String dataRoot, Deque<JsonNode> expected) {
            this.name = name;
            this.dataRoot = dataRoot;
            this.expected = expected;
        }

        Object take(String method, Query<?> query) {
            JsonNode next = expected.poll();
            if (next == null) {
                throw new AssertionError("Not expected: " + method + " " + query);
            }
            assertEquals(next.get("method").textValue(), method);
            String wire = query.toJson();
            Matcher token = TOKEN.matcher(wire);
            if (next.get("wire").textValue().contains("{token}") && token.find()) {
                wire = wire.replace(token.group(1), "{token}");
            }
            assertEquals(next.get("wire").textValue(), wire);
            assertEquals(next.path("store").asText(name), name);
            if (next.has("fails")) {
                String message = next.at("/fails/message").textValue();
                String code = next.at("/fails/code").textValue();
                throw code == null ? new IllegalStateException(message) : new GraphQueryException(code, message);
            }
            String answer = next.path("answer").toString();
            return Dataset.parse(answer.isEmpty() ? "null" : answer);
        }

        @Override
        public Set<QueryFeature> supports() {
            return Set.of(QueryFeature.ASK);
        }

        @Override
        public String dataRoot() {
            return dataRoot;
        }

        @Override
        public Object readQuery(Query<?> query) {
            return take("readQuery", query);
        }

        @Override
        public Object createQuery(Query<?> query) {
            return take("createQuery", query);
        }

        @Override
        public Object updateQuery(Query<?> query) {
            return take("updateQuery", query);
        }

        @Override
        public Object deleteQuery(Query<?> query) {
            return take("deleteQuery", query);
        }

        @Override
        public String toString() {
            return name;
        }
    }

    static final class GraphStore extends Store {

        private GraphStore(String name, String dataRoot, Deque<JsonNode> expected) {
            super(name, dataRoot, expected);
        }

        @Override
        public Object graphQuery(Query<?> query) {
            return take("graphQuery", query);
        }
    }
}
