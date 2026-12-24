package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Prefix;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.inventory.Part_;
import cm.linked.fixtures.notes.Route_;
import cm.linked.fixtures.notes.Section_;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.graph.GraphTargets;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Query;
import cm.linked.shacl.NodeShape_;
import cm.linked.shacl.PropertyShape_;
import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeGraphSync;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.ShapeSource;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.storage.RemoteDataset;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

/** Every case of the contract about shapes in graphs of their own, and what no case says. */
class ShapeGraphSyncTest {

    private static final Map<String, ShapeSource> SHAPES = Map.of(
            "Topic", Topic_.SHAPE,
            "Section", Section_.SHAPE,
            "Part", Part_.SHAPE,
            "Route", Route_.SHAPE,
            "NodeShape", NodeShape_.SHAPE,
            "PropertyShape", PropertyShape_.SHAPE);

    private static final GraphTargets PACKAGES = new GraphTargets(GraphTargets.PACKAGE, GraphTargets.PACKAGE);

    @BeforeAll
    static void registerPrefix() {
        Prefix.add("ex", "https://data.example.org/");
    }

    @AfterEach
    void forget() {
        clear();
    }

    private static void clear() {
        GraphTargets.set(PACKAGES);
        LinkedStorage.setDefaultDataset(null);
        SHAPES.values().forEach(LinkedStorage::unsetDatasetForShape);
    }

    @TestFactory
    Stream<DynamicTest> syncsShapes() {
        return Contract.nextCases("sync").stream()
                .filter(one -> one.get("sync").textValue().equals("shapes"))
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> check(one)));
    }

    private static Stream<String> texts(JsonNode list) {
        return StreamSupport.stream(list.spliterator(), false).map(JsonNode::asText);
    }

    private static ShapeRegistry registry(JsonNode names) {
        return new ShapeRegistry().register(texts(names).map(SHAPES::get).toArray(ShapeSource[]::new));
    }

    private static void check(JsonNode one) {
        clear();
        if (one.has("targets")) {
            GraphTargets.set(new GraphTargets(
                    GraphTargets.PACKAGE, one.at("/targets/shapeGraph").textValue()));
        }
        Deque<JsonNode> expected = new ArrayDeque<>();
        Map<String, Store> stores = new TreeMap<>();
        one.get("stores")
                .fields()
                .forEachRemaining(entry -> stores.put(
                        entry.getKey(),
                        entry.getValue().path("graphQueries").asText().equals("missing")
                                ? new Store(entry.getKey(), expected)
                                : new GraphStore(entry.getKey(), expected)));
        JsonNode routed = one.path("routed");
        ShapeGraphSync sync = new ShapeGraphSync(registry(one.path("registered")));
        if (!routed.isMissingNode()) {
            LinkedStorage.setDefaultDataset(stores.get(routed.get("default").asText()));
            routed.get("pins")
                    .fields()
                    .forEachRemaining(pin -> LinkedStorage.setDatasetForShapes(
                            stores.get(pin.getKey()),
                            texts(pin.getValue()).map(SHAPES::get).toArray(ShapeSource[]::new)));
            checkRoutes(one.get("goesTo"), sync.routes());
        }
        for (JsonNode run : one.get("runs")) {
            run.get("exchanges").forEach(expected::add);
            ShapeGraphSync asked = with(sync, run.get("options"));
            List<String> warnings = warnings(() -> {
                if (run.has("error")) {
                    RuntimeException problem = assertThrows(
                            RuntimeException.class,
                            () -> asked.run(stores.values().iterator().next()));
                    assertTrue(
                            run.at("/error/message").textValue().contains(problem.getMessage()), problem::getMessage);
                } else if (routed.isMissingNode()) {
                    checkResult(
                            run.get("result"),
                            asked.run(stores.values().iterator().next()));
                } else {
                    checkRouted(run.get("result"), asked.runRouted());
                }
            });
            assertEquals(List.of(), List.copyOf(expected), "Not all of this was sent");
            assertEquals(run.path("warnings").size(), warnings.size(), warnings::toString);
        }
    }

    private static ShapeGraphSync with(ShapeGraphSync sync, JsonNode options) {
        ShapeGraphSync asked = sync;
        if (options.has("packages")) {
            asked = asked.packages(texts(options.get("packages")).toArray(String[]::new));
        }
        if (options.has("appShapes")) {
            String graph = options.at("/appShapes/graph").textValue();
            asked = options.at("/appShapes/package").isMissingNode()
                    ? asked.appGraph(graph)
                    : asked.appGraph(graph, options.at("/appShapes/package").textValue());
        }
        asked = options.path("force").asBoolean() ? asked.forced() : asked;
        return options.path("orphanScope").asText().equals("all") ? asked.dropUnregistered() : asked;
    }

    private static void checkRoutes(JsonNode goesTo, ShapeGraphSync.Routes routes) {
        Map<String, List<String>> packages = new TreeMap<>();
        routes.packages().forEach((name, stores) -> packages.put(name, names(stores)));
        Map<String, List<String>> expected = new TreeMap<>();
        goesTo.get("shapes")
                .fields()
                .forEachRemaining(entry ->
                        expected.put(entry.getKey(), texts(entry.getValue()).toList()));
        assertEquals(expected, packages);
        assertEquals(texts(goesTo.get("appShapes")).toList(), names(routes.appGraph()));
    }

    private static List<String> names(List<Dataset> stores) {
        return stores.stream().map(Object::toString).toList();
    }

    private static void checkResult(JsonNode expected, ShapeGraphSync.Result result) {
        assertEquals(texts(expected.get("written")).toList(), result.written());
        assertEquals(texts(expected.get("skipped")).toList(), result.unchanged());
        assertEquals(texts(expected.get("pruned")).toList(), result.dropped());
        assertEquals(expected.get("cleaned").intValue(), result.cleaned());
        assertEquals(
                expected.path("appGraph").asText("none"),
                result.appGraph()
                        .map(change -> change == ShapeGraphSync.Change.UNCHANGED
                                ? "skipped"
                                : change.name().toLowerCase(java.util.Locale.ROOT))
                        .orElse("none"));
        assertEquals(
                expected.path("defaultGraph").asInt(-1), result.inDefaultGraph().orElse(-1));
        assertEquals(expected.get("target").textValue(), result.target());
        assertEquals(expected.path("fallback").asBoolean(), result.fallback());
    }

    private static void checkRouted(JsonNode expected, ShapeGraphSync.RoutedResult result) {
        assertEquals(expected.get("targets").size(), result.synced().size());
        for (int i = 0; i < result.synced().size(); i++) {
            JsonNode target = expected.get("targets").get(i);
            ShapeGraphSync.Synced synced = result.synced().get(i);
            assertEquals(target.get("dataset").textValue(), "Store \"" + synced.dataset() + "\"");
            checkResult(target.get("result"), synced.result());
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

    private static void checkGraphs(JsonNode expected, List<ShapeGraphSync.PackageGraph> graphs) {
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

    private static List<String> warnings(Runnable code) {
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
        Logger logger = Logger.getLogger(ShapeGraphSync.class.getName());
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
    private static class Store implements Dataset {

        private final String name;
        private final Deque<JsonNode> expected;

        private Store(String name, Deque<JsonNode> expected) {
            this.name = name;
            this.expected = expected;
        }

        Object take(String method, Query<?> query) {
            JsonNode next = expected.poll();
            if (next == null) {
                throw new AssertionError("Not expected: " + method + " " + query);
            }
            assertEquals(next.get("method").textValue(), method);
            assertEquals(next.get("wire").textValue(), query.toJson());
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

    private static final class GraphStore extends Store {

        private GraphStore(String name, Deque<JsonNode> expected) {
            super(name, expected);
        }

        @Override
        public Object graphQuery(Query<?> query) {
            return take("graphQuery", query);
        }
    }

    @TestFactory
    Stream<DynamicTest> readsTheGraphTargets() {
        return Contract.nextCases("config").stream()
                .filter(one -> !one.has("file"))
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> {
                            Map<String, String> variables = new TreeMap<>();
                            one.get("env")
                                    .fields()
                                    .forEachRemaining(entry -> variables.put(
                                            entry.getKey(), entry.getValue().textValue()));
                            if (one.has("error")) {
                                assertEquals(
                                        one.at("/error/message").textValue(),
                                        assertThrows(
                                                        IllegalArgumentException.class,
                                                        () -> GraphTargets.fromEnvironment(variables))
                                                .getMessage());
                                return;
                            }
                            ObjectNode expected = one.get("result").deepCopy();
                            GraphTargets targets = GraphTargets.fromEnvironment(variables);
                            // One that is not stated is what the core falls back to.
                            assertEquals(
                                    expected.path("ontologyGraph").asText(GraphTargets.PACKAGE),
                                    targets.ontologyGraph());
                            assertEquals(
                                    expected.path("shapeGraph").asText(GraphTargets.PACKAGE), targets.shapeGraph());
                        }));
    }

    /** All of it through a data server, which takes no shape on its own. */
    @Test
    void writesThroughADataServer() {
        List<String> sent = new ArrayList<>();
        try (TestServer server = new TestServer(request -> {
            sent.add(request.path().substring(request.path().lastIndexOf('/') + 1));
            return new TestServer.Answer(200, Map.of(), request.path().endsWith("readQuery") ? "[]" : "{}");
        })) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url(), "T"));
            ShapeGraphSync.RoutedResult result = new ShapeGraphSync(new ShapeRegistry().register(Topic_.SHAPE))
                    .packages("@example/Field_Notes")
                    .runRouted();
            result.orThrow();
            assertEquals(
                    List.of("@example/Field_Notes"),
                    result.synced().get(0).result().written());
            assertEquals(
                    List.of("readQuery", "graphQuery", "readQuery", "readQuery"),
                    sent.stream().filter(one -> !one.equals("ping")).toList());
        }
    }

    @Test
    void refusesWhatWouldGoWrong() {
        ShapeRegistry empty = new ShapeRegistry();
        ShapeGraphSync sync = new ShapeGraphSync(empty);
        assertTrue(assertThrows(IllegalArgumentException.class, () -> sync.packages("@example/none"))
                .getMessage()
                .contains("@example/none"));
        assertThrows(IllegalArgumentException.class, sync::packages);
        assertThrows(NullPointerException.class, () -> sync.appGraph(null));
        FakeDataset dataset = FakeDataset.answering("[]");
        // With no shapes of its own, the application would drop those of everybody else.
        assertThrows(IllegalStateException.class, () -> sync.dropUnregistered().run(dataset));
        ShapeCatalog branch = ShapeCatalog.fromJson("branch", "[]");
        assertThrows(IllegalStateException.class, () -> ShapeCatalog.withShapeCatalog(branch, () -> sync.run(dataset)));
        assertThrows(IllegalStateException.class, sync::runRouted);
        assertEquals(List.of(), dataset.sent);
    }

    /** Shapes that are registered later are in the next run of the same sync. */
    @Test
    void readsTheShapesOnEveryRun() {
        FakeDataset dataset = new FakeDataset(query -> query.contains("graph_create") ? "{}" : "[]");
        ShapeRegistry registry = new ShapeRegistry().register(Topic_.SHAPE);
        ShapeGraphSync sync = new ShapeGraphSync(registry).packages("@example/Field_Notes");
        sync.run(dataset);
        registry.register(Section_.SHAPE);
        sync.run(dataset);
        List<String> written = dataset.sent.stream()
                .filter(one -> one.contains("graph_create"))
                .toList();
        assertEquals(2, written.size());
        assertFalse(written.get(0).contains(":Section"));
        assertTrue(written.get(1).contains(":Section"));
    }

    @Test
    void keepsWhatMovedWhenAsked() {
        List<String> sent = new ArrayList<>();
        FakeDataset main = new FakeDataset(query -> {
            sent.add(query);
            return query.contains("ShapesGraph\",\"fields\"")
                    ? "[{\"id\":\"https://linked.cm/pkg/field-notes/graph/shapes\",\"package\":\"@example/Field_Notes\"}]"
                    : query.contains("graph_") ? "{}" : "[]";
        });
        FakeDataset other = new FakeDataset(query -> query.contains("graph_") ? "{}" : "[]");
        LinkedStorage.setDefaultDataset(main);
        LinkedStorage.setDatasetForShapes(other, Topic_.SHAPE, NodeShape_.SHAPE, PropertyShape_.SHAPE);
        ShapeGraphSync sync =
                new ShapeGraphSync(new ShapeRegistry().register(Topic_.SHAPE)).packages("@example/Field_Notes");
        assertEquals(List.of(), sync.keepMoved().runRouted().dropped());
        assertFalse(sent.stream().anyMatch(one -> one.contains("graph_d")));
        assertEquals(1, sync.runRouted().dropped().size());
        assertTrue(sent.stream().anyMatch(one -> one.contains("graph_d")));
    }

    /** Packages that were not asked for are not gone. */
    @Test
    void dropsNothingWhenOnlySomePackagesAreSynced() {
        FakeDataset dataset = new FakeDataset(query -> query.contains("ShapesGraph\",\"fields\"")
                ? "[{\"id\":\"https://linked.cm/pkg/old/graph/shapes\",\"package\":\"@example/old\"}]"
                : "[]");
        ShapeGraphSync.Result result = new ShapeGraphSync(new ShapeRegistry().register(Topic_.SHAPE))
                .packages("@example/Field_Notes")
                .dropUnregistered()
                .run(dataset);
        assertEquals(List.of(), result.dropped());
        assertFalse(dataset.sent.stream().anyMatch(one -> one.contains("graph_drop") || one.contains("graph_delete")));
    }

    @Test
    void namesWhatAnotherSettingLeft() {
        GraphTargets.set(new GraphTargets(GraphTargets.PACKAGE, "urn:graph:shapes"));
        FakeDataset dataset = new FakeDataset(query -> query.contains("ShapesGraph\",\"fields\"")
                ? "[{\"id\":\"https://linked.cm/pkg/old/graph/shapes\",\"package\":\"@example/old\"}]"
                : query.contains("shapeHash") ? "[{\"id\":\"urn:s1\",\"shapeHash\":\"x\"}]" : "null");
        List<String> warnings =
                warnings(() -> new ShapeGraphSync(new ShapeRegistry().register(Topic_.SHAPE)).run(dataset));
        assertEquals(1, warnings.size());
        assertTrue(warnings.get(0).contains("https://linked.cm/pkg/old/graph/shapes"), warnings::toString);
        assertTrue(warnings.get(0).contains("1 shapes in the default graph"), warnings::toString);
    }
}
