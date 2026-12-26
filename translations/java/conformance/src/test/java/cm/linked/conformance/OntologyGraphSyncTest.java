package cm.linked.conformance;

import static cm.linked.conformance.SyncCases.names;
import static cm.linked.conformance.SyncCases.texts;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Ref;
import cm.linked.conformance.SyncCases.Store;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.fixtures.people.Person_;
import cm.linked.graph.GraphTargets;
import cm.linked.graph.OntologyGraph_;
import cm.linked.graph.RoutedResult;
import cm.linked.ontology.Ontology;
import cm.linked.ontology.OntologyGraphSync;
import cm.linked.ontology.Rdfs;
import cm.linked.ontology.TurtleReader;
import cm.linked.query.Triple;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.ShapeSource;
import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import cm.linked.storage.RemoteDataset;
import cm.linked.turtle.Rdf4jTurtleReader;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

/** Every case of the contract about Turtle and about ontologies in graphs, and what no case says. */
class OntologyGraphSyncTest {

    private static final Map<String, ShapeSource> SHAPES =
            Map.of("Topic", Topic_.SHAPE, "OntologyGraph", OntologyGraph_.SHAPE);

    private static final String BIRDS =
            "@prefix : <https://example.org/birds/> .\n:Owl <" + Rdfs.subClassOf + "> :Bird .\n";

    @AfterEach
    void forget() {
        clear();
    }

    private static void clear() {
        GraphTargets.set(new GraphTargets(GraphTargets.PACKAGE, GraphTargets.PACKAGE));
        LinkedStorage.setDefaultDataset(null);
        SHAPES.values().forEach(LinkedStorage::unsetDatasetForShape);
    }

    /** An ontology whose files have these texts. */
    private static Ontology ontology(String packageName, String name, String namespace, Map<String, String> files) {
        Ontology ontology = Ontology.of(packageName, name, namespace, Map.of());
        return files.isEmpty() ? ontology : ontology.withData(file -> stream(files.get(file)), inOrder(files));
    }

    private static String[] inOrder(Map<String, String> files) {
        return files.keySet().toArray(String[]::new);
    }

    private static InputStream stream(String text) {
        return text == null ? null : new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8));
    }

    private static OntologyGraphSync sync(Ontology... ontologies) {
        return new OntologyGraphSync(List.of(ontologies), new ShapeRegistry());
    }

    private static Ontology birds(String turtle) {
        return ontology("@example/birds", "birds", "https://example.org/birds/", Map.of("birds.ttl", turtle));
    }

    private static List<String> warnings(Runnable code) {
        return SyncCases.warnings(OntologyGraphSync.class, code);
    }

    @TestFactory
    Stream<DynamicTest> syncsOntologies() {
        return Contract.casesOf("sync").stream()
                .filter(one -> one.get("sync").textValue().equals("ontologies"))
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> check(one)));
    }

    private static void check(JsonNode one) {
        clear();
        if (one.has("targets")) {
            GraphTargets.set(new GraphTargets(one.at("/targets/ontologyGraph").textValue(), GraphTargets.PACKAGE));
        }
        Deque<JsonNode> expected = new ArrayDeque<>();
        Map<String, Store> stores = SyncCases.stores(one, expected);
        List<Ontology> ontologies = new ArrayList<>();
        for (JsonNode ontology : one.path("ontologies")) {
            Map<String, String> files = new LinkedHashMap<>();
            boolean unreadable = ontology.path("unreadable").asBoolean();
            ontology.path("files")
                    .fields()
                    .forEachRemaining(file -> files.put(
                            file.getKey(), unreadable ? null : file.getValue().textValue()));
            ontologies.add(ontology(
                    ontology.get("package").textValue(),
                    ontology.get("name").textValue(),
                    ontology.get("namespace").textValue(),
                    files));
        }
        OntologyGraphSync sync = new OntologyGraphSync(
                ontologies,
                new ShapeRegistry()
                        .register(texts(one.path("registered")).map(SHAPES::get).toArray(ShapeSource[]::new)));
        JsonNode routed = one.path("routed");
        if (!routed.isMissingNode()) {
            LinkedStorage.setDefaultDataset(stores.get(routed.get("default").asText()));
            routed.get("pins")
                    .fields()
                    .forEachRemaining(pin -> LinkedStorage.setDatasetForShapes(
                            stores.get(pin.getKey()),
                            texts(pin.getValue()).map(SHAPES::get).toArray(ShapeSource[]::new)));
            Map<String, List<String>> goesTo = new TreeMap<>();
            one.at("/goesTo/ontologies")
                    .fields()
                    .forEachRemaining(entry ->
                            goesTo.put(entry.getKey(), texts(entry.getValue()).toList()));
            Map<String, List<String>> routes = new TreeMap<>();
            sync.routes().forEach((name, datasets) -> routes.put(name, names(datasets)));
            assertEquals(goesTo, routes);
        }
        for (JsonNode run : one.get("runs")) {
            run.get("exchanges").forEach(expected::add);
            OntologyGraphSync asked = with(sync, run.get("options"));
            Dataset first = stores.values().iterator().next();
            List<String> warnings = warnings(() -> {
                if (run.has("error")) {
                    checkProblem(
                            run.at("/error/message").textValue(),
                            assertThrows(RuntimeException.class, () -> asked.run(first)));
                } else if (routed.isMissingNode()) {
                    checkResult(run.get("result"), asked.run(first));
                } else {
                    SyncCases.checkRouted(run.get("result"), asked.runRouted(), OntologyGraphSyncTest::checkResult);
                }
            });
            assertEquals(List.of(), List.copyOf(expected), "Not all of this was sent");
            assertEquals(run.path("warnings").size(), warnings.size(), warnings::toString);
        }
    }

    /** What a store threw comes through; what the sync refuses has words of its own. */
    private static void checkProblem(String expected, RuntimeException problem) {
        if (expected.startsWith("[syncOntologies]")) {
            assertEquals(UnsupportedOperationException.class, problem.getClass());
        } else {
            assertTrue(expected.contains(problem.getMessage()), problem::getMessage);
        }
    }

    private static OntologyGraphSync with(OntologyGraphSync sync, JsonNode options) {
        OntologyGraphSync asked = sync;
        if (options.has("packages")) {
            asked = asked.packages(texts(options.get("packages")).toArray(String[]::new));
        }
        asked = options.path("force").asBoolean() ? asked.forced() : asked;
        asked = options.path("prune").asBoolean(true) ? asked : asked.keepMoved();
        return options.path("orphanScope").asText().equals("all") ? asked.dropUnregistered() : asked;
    }

    private static void checkResult(JsonNode expected, OntologyGraphSync.Result result) {
        assertEquals(texts(expected.get("written")).toList(), result.written());
        List<String> left = new ArrayList<>(result.unchanged());
        left.addAll(result.unreadable());
        assertEquals(
                texts(expected.get("skipped")).toList(), left.stream().sorted().toList());
        assertEquals(texts(expected.get("pruned")).toList(), result.dropped());
        assertEquals(expected.get("target").textValue(), result.target());
    }

    /** The files of a case as the ontology of one package, through a whole sync. */
    @TestFactory
    Stream<DynamicTest> readsTurtle() {
        return Contract.casesOf("turtle").stream()
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> checkTurtle(one)));
    }

    private static void checkTurtle(JsonNode one) {
        Map<String, String> files = new TreeMap<>();
        one.get("files").forEach(file -> files.put("file" + files.size() + ".ttl", file.textValue()));
        FakeDataset dataset = FakeDataset.answering("[]");
        OntologyGraphSync sync = sync(ontology("@example/x", "x", "https://example.org/x/", files))
                .withoutTrial();
        if (one.path("refused").asBoolean()) {
            assertEquals(
                    1,
                    warnings(() -> assertEquals(
                                    List.of("@example/x"), sync.run(dataset).unreadable()))
                            .size());
            assertFalse(dataset.sent.stream().anyMatch(query -> query.contains("graph_")));
            return;
        }
        List<String> warnings = warnings(() -> sync.run(dataset));
        if (one.path("note").asText().contains("may refuse it") && !warnings.isEmpty()) {
            return;
        }
        assertEquals(List.of(), warnings);
        JsonNode written = Contract.tree(Dataset.parse(dataset.sent.get(dataset.sent.size() - 1)));
        assertEquals(one.get("hash"), written.get("contentHash"));
        assertEquals(
                sameNodes(one.get("nTriples").textValue()),
                sameNodes(written.at("/content/text").textValue()));

        TreeSet<String> superclasses = new TreeSet<>();
        for (String file : files.values()) {
            for (Triple triple : new Rdf4jTurtleReader().read(file)) {
                if (triple.predicate().equals(Ref.of(Rdfs.subClassOf))
                        && triple.object() instanceof Triple.Node node
                        && !node.ref().id().startsWith("_:")
                        && !triple.subject().id().startsWith("_:")) {
                    superclasses.add(triple.subject().id() + " " + node.ref().id());
                }
            }
        }
        assertEquals(
                StreamSupport.stream(one.get("subClassOf").spliterator(), false)
                        .map(pair ->
                                pair.get("s").textValue() + " " + pair.get("o").textValue())
                        .collect(Collectors.toCollection(TreeSet::new)),
                superclasses);
    }

    /**
     * The lines as a set, with each node without a name called by what is said of it: the order of the triples, and so
     * the labels, are free where a node is described in place.
     */
    private static List<String> sameNodes(String nTriples) {
        List<String> lines = nTriples.lines().toList();
        Pattern label = Pattern.compile("_:\\w+");
        if (!label.matcher(nTriples).find()) {
            return lines;
        }
        Map<String, String> names = new HashMap<>();
        label.matcher(nTriples).results().forEach(found -> names.put(found.group(), ""));
        // Each round tells the nodes apart by what one step further says.
        for (int round = 0; round <= names.size(); round++) {
            Map<String, String> next = new HashMap<>();
            names.keySet()
                    .forEach(node -> next.put(
                            node,
                            Integer.toHexString(lines.stream()
                                    .filter(line -> line.contains(node + " "))
                                    .map(line -> label.matcher(line)
                                            .replaceAll(one -> one.group().equals(node)
                                                    ? "_:self"
                                                    : "_:" + names.get(one.group())))
                                    .sorted()
                                    .toList()
                                    .hashCode())));
            names.putAll(next);
        }
        assertEquals(names.size(), new HashSet<>(names.values()).size(), "Nodes that cannot be told apart");
        return lines.stream()
                .map(line -> label.matcher(line).replaceAll(one -> "_:" + names.get(one.group())))
                .sorted()
                .toList();
    }

    /** What the parser lets through and N-Triples cannot hold. */
    @Test
    void leavesOutAPackageThatCannotBeStored() {
        Map<String, String> wrong = Map.of(
                "<urn:a> <urn:b> \"\\ud800\" .",
                "half a character",
                "<urn:a> <urn:b> <<<urn:c> <urn:d> <urn:e>>> .",
                "a triple about a triple",
                "<a> <urn:b> <urn:c> .",
                "line 1",
                "<urn:a> <urn:b> " + "[ <urn:b> ".repeat(100_000) + "] ".repeat(100_000) + ".",
                "too deep",
                "<urn:a> <urn:b> <urn:c> . <urn:d>",
                "end of file");
        wrong.forEach((turtle, why) -> {
            FakeDataset dataset = FakeDataset.answering("[]");
            List<String> warnings = warnings(() -> assertEquals(
                    List.of("@example/birds"), sync(birds(turtle)).run(dataset).unreadable()));
            assertEquals(1, warnings.size());
            for (String part : List.of("@example/birds", "birds.ttl", why)) {
                assertTrue(warnings.get(0).contains(part), warnings::toString);
            }
            assertFalse(dataset.sent.stream().anyMatch(query -> query.contains("graph_")));
        });
    }

    /** The files are read again on every run, and a node without a name has the same label each time. */
    @Test
    void writesTheSameTextForTheSameFiles() {
        String turtle = "<urn:a> <urn:b> [ <urn:c> [] ], (1 2), \"x\"@EN-gb, \"x\"@en-GB . _:x <urn:b> _:x .";
        List<String> written = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            FakeDataset dataset = FakeDataset.answering("[]");
            sync(birds(turtle)).withoutTrial().run(dataset);
            written.add(dataset.sent.get(dataset.sent.size() - 1));
        }
        assertEquals(written.get(0), written.get(1));
        assertTrue(written.get(0).contains("_:b0"), written.get(0));
        assertEquals(written.get(0).indexOf("@en-gb"), written.get(0).lastIndexOf("@en-gb"));
    }

    private static List<String> trials(FakeDataset dataset) {
        return dataset.sent.stream()
                .filter(query -> query.contains("\"graph_create\"") && query.contains("inference-probe"))
                .toList();
    }

    @Test
    void triesEveryDatasetOnce() {
        FakeDataset first = new FakeDataset(query -> query.contains("\"ask\"") ? "true" : "[]");
        FakeDataset second = new FakeDataset(query -> query.contains("\"ask\"") ? "false" : "[]");
        OntologyGraphSync sync = sync(birds(BIRDS));
        assertEquals(List.of(), warnings(() -> {
            sync.run(first);
            sync.run(first);
        }));
        assertEquals(2, trials(first).size());
        List<String> warnings = warnings(() -> {
            sync.withoutTrial().run(second);
            assertEquals(0, trials(second).size());
            sync.run(second);
            sync.run(second);
        });
        assertEquals(2, trials(second).size());
        assertEquals(1, warnings.size());
        assertTrue(warnings.get(0).contains("subclasses through nothing"), warnings::toString);
    }

    /** A trial that failed says nothing of the dataset, so the next run tries again, but warns once. */
    @Test
    void triesAgainAfterAProblem() {
        boolean[] broken = {true};
        FakeDataset dataset = new FakeDataset(query -> {
            if (broken[0] && query.contains("inference-probe")) {
                throw new IllegalStateException("out of order");
            }
            return query.contains("\"ask\"") ? "true" : "[]";
        });
        OntologyGraphSync sync = sync(birds(BIRDS));
        assertEquals(
                1,
                warnings(() -> {
                            sync.run(dataset);
                            sync.run(dataset);
                        })
                        .size());
        broken[0] = false;
        dataset.sent.clear();
        sync.run(dataset);
        assertEquals(2, trials(dataset).size());
    }

    /** A server may know no shape for classes. The graphs of the trial go all the same. */
    @Test
    void cleansUpWhenAServerRefusesTheTrial() {
        List<String> sent = new ArrayList<>();
        try (TestServer server = new TestServer(request -> {
            sent.add(request.body());
            boolean reads = request.path().endsWith("readQuery");
            return request.path().endsWith("updateQuery")
                    ? new TestServer.Answer(400, Map.of(), "{\"error\":\"Invalid query\"}")
                    : new TestServer.Answer(
                            200, Map.of(), !reads ? "{}" : request.body().contains("\"ask\"") ? "false" : "[]");
        })) {
            List<String> warnings = warnings(() -> assertEquals(
                    List.of("@example/birds"),
                    sync(birds(BIRDS)).run(new RemoteDataset(server.url(), "T")).written()));
            assertEquals(1, warnings.size());
            assertTrue(warnings.get(0).contains("Invalid query"), warnings::toString);
            assertEquals(
                    2, sent.stream().filter(body -> body.contains("graph_drop")).count());
        }
    }

    /** Nothing is asked before it is known that the files can be read. */
    @Test
    void needsAReader() throws Exception {
        FakeDataset dataset = FakeDataset.answering("[]");
        ClassLoader before = Thread.currentThread().getContextClassLoader();
        URL core = OntologyGraphSync.class.getProtectionDomain().getCodeSource().getLocation();
        try (URLClassLoader bare = new URLClassLoader(new URL[] {core}, ClassLoader.getPlatformClassLoader())) {
            Thread.currentThread().setContextClassLoader(bare);
            Class<?> type = bare.loadClass(OntologyGraphSync.class.getName());
            Object sync = type.getConstructor().newInstance();
            Throwable problem = assertThrows(
                            java.lang.reflect.InvocationTargetException.class,
                            () -> type.getMethod("runRouted").invoke(sync))
                    .getCause();
            assertEquals("java.lang.IllegalStateException", problem.getClass().getName());
            assertTrue(problem.getMessage().contains("cm.linked:linked-turtle"), problem::getMessage);
        } finally {
            Thread.currentThread().setContextClassLoader(before);
        }
        TurtleReader own =
                turtle -> List.of(new Triple(Ref.of("urn:a"), Ref.of("urn:b"), new Triple.Node(Ref.of("urn:c")), null));
        sync(birds("whatever")).readBy(own).withoutTrial().run(dataset);
        assertTrue(dataset.sent.get(2).contains("<urn:a> <urn:b> <urn:c> .\\n\""), dataset.sent::toString);
    }

    @Test
    void refusesWhatWouldGoWrong() {
        FakeDataset dataset = FakeDataset.answering("[]");
        assertThrows(IllegalArgumentException.class, () -> sync(birds(BIRDS)).packages());
        // With no ontologies of its own, the application would drop those of everybody else.
        assertThrows(
                IllegalStateException.class, () -> sync().dropUnregistered().run(dataset));
        ShapeCatalog branch = ShapeCatalog.fromJson("branch", "[]");
        assertThrows(
                IllegalStateException.class,
                () -> ShapeCatalog.withShapeCatalog(
                        branch, () -> sync(birds(BIRDS)).run(dataset)));
        assertEquals(List.of(), dataset.sent);
    }

    /** The IRI of the graph starts with the root of the package. */
    @Test
    void namesTheGraphAfterThePackage() {
        FakeDataset dataset = FakeDataset.answering("[]");
        sync(Ontology.of(
                                new PackageInfo("@acme/crm", "https://acme.example/"),
                                "crm",
                                "https://acme.example/",
                                Map.of())
                        .withData(file -> stream(BIRDS), "crm.ttl"))
                .withoutTrial()
                .run(dataset);
        assertTrue(
                dataset.sent.get(2).contains("\"graph\":\"https://acme.example/pkg/crm/graph/ontology\""),
                dataset.sent::toString);
    }

    /** What is on the class path, through a data server. */
    @Test
    void writesThroughADataServer() {
        List<String> sent = new ArrayList<>();
        try (TestServer server = new TestServer(request -> {
            sent.add(request.path().substring(request.path().lastIndexOf('/') + 1));
            return new TestServer.Answer(
                    200,
                    Map.of(),
                    !request.path().endsWith("readQuery")
                            ? "{}"
                            : request.body().contains("\"ask\"") ? "true" : "[]");
        })) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url(), "T"));
            RoutedResult<OntologyGraphSync.Result> result =
                    new OntologyGraphSync().packages("@_linked/core").runRouted();
            result.orThrow();
            assertEquals(
                    List.of("@_linked/core"), result.synced().get(0).result().written());
            assertEquals(
                    List.of(
                            "readQuery",
                            "readQuery",
                            "readQuery",
                            "graphQuery",
                            "graphQuery",
                            "readQuery",
                            "graphQuery",
                            "graphQuery",
                            "graphQuery",
                            "readQuery"),
                    sent.stream().filter(one -> !one.equals("ping")).toList());
        }
    }

    /**
     * Writing, a second run, a changed ontology and one that is gone, against the test server of the contract. {@code
     * LINKED_REFERENCE_SERVER} is its url, and its token is {@code T}.
     */
    @Test
    void syncsWithAServer() throws Exception {
        String url = System.getenv("LINKED_REFERENCE_SERVER");
        Assumptions.assumeTrue(url != null, "LINKED_REFERENCE_SERVER is not set");
        TestServer.reset(url, "T");
        Dataset server = new RemoteDataset(url, "T");
        Ontology trees = ontology(
                "@example/trees",
                "trees",
                "https://example.org/trees/",
                Map.of("trees.ttl", "<urn:oak> <" + Rdfs.subClassOf + "> [ a <urn:tree> ] ."));
        String more = BIRDS + ":Finch <" + Rdfs.subClassOf + "> <"
                + Person_.SHAPE.definition().targetClass() + "> . <urn:tweety> a :Finch .\n";
        assertEquals(List.of(), warnings(() -> {
            assertDone(sync(birds(BIRDS), trees).run(server), "[@example/birds, @example/trees] [] []");
            assertDone(sync(birds(BIRDS), trees).run(server), "[] [@example/birds, @example/trees] []");
            assertDone(sync(birds(more), trees).run(server), "[@example/birds] [@example/trees] []");
            assertDone(sync(birds(more)).dropUnregistered().run(server), "[] [@example/birds] [@example/trees]");
        }));
        String graph = "https://linked.cm/pkg/birds/graph/ontology";
        assertEquals(
                List.of(graph),
                OntologyGraph_.select(g -> g.packageName).exec(server).stream()
                        .map(record -> record.id())
                        .toList());
        // What the ontologies are for: the changed one makes a node of a subclass a person.
        assertTrue(Person_.exists("urn:tweety").from(graph).exec(server));
        assertFalse(Person_.exists("urn:nobody").from(graph).exec(server));
        TestServer.reset(url, "T");
    }

    private static void assertDone(OntologyGraphSync.Result result, String expected) {
        assertEquals(expected, result.written() + " " + result.unchanged() + " " + result.dropped());
    }
}
