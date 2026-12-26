package cm.linked.storage;

import static cm.linked.query.Expr.count;
import static cm.linked.query.Linked.fields;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.conformance.TestServer;
import cm.linked.conformance.TestServer.Answer;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.AnswerException;
import cm.linked.query.Linked;
import cm.linked.query.Mutation;
import cm.linked.query.Query;
import cm.linked.query.Row;
import cm.linked.shape.ShapeSync;
import java.lang.management.ManagementFactory;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletionException;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** What the cases of the contract do not say about a data server, over HTTP. */
class RemoteDatasetTest {

    private static final String TOKEN = "s3cret-t0ken";

    private static final Query<List<Person>> NAMES = Person_.select(p -> p.name);

    @AfterEach
    void forgetDatasets() {
        LinkedStorage.setDefaultDataset(null);
        LinkedStorage.unsetDatasetForShape(Metric_.SHAPE);
    }

    @Test
    void readsTypedRows() {
        try (TestServer server = TestServer.answering(
                200, "[{\"id\":\"urn:p1\",\"name\":\"Moa\",\"friends\":[{\"id\":\"urn:p2\",\"name\":\"Jinx\"}]}]")) {
            List<Person> people =
                    Person_.select(p -> fields(p.name, p.friends().name)).exec(new RemoteDataset(server.url(), TOKEN));
            assertEquals("Moa", people.get(0).name());
            assertEquals("Jinx", people.get(0).friends().iterator().next().name());
            String problem = assertThrows(IllegalStateException.class, people.get(0)::hobby)
                    .getMessage();
            assertTrue(problem.contains("'hobby' was not selected"), problem);
            assertEquals("Bearer " + TOKEN, server.requests.get(0).headers().get("authorization"));
        }
    }

    @Test
    void sendsGroupedQueries() {
        var groups = Person_.select(p -> fields(
                        p.hobby.as("hobby"),
                        count().as("n"),
                        p.birthDate.min().as("first"),
                        p.birthDate.max().as("last")))
                .groupBy("hobby");
        try (TestServer server = TestServer.answering(
                200,
                "[{\"hobby\":\"Chess\",\"n\":2,\"first\":{\"__dt\":\"1985-01-01T00:00:00.000Z\"},\"last\":null}]")) {
            List<Row> rows = groups.exec(new RemoteDataset(server.url()));
            assertEquals(2L, rows.get(0).get("n"));
        }
        try (TestServer old = TestServer.answering(501, "{\"error\":\"This store knows no groupBy\"}")) {
            String refusal = assertThrows(RemoteDatasetException.class, () -> groups.exec(new RemoteDataset(old.url())))
                    .getMessage();
            assertTrue(refusal.contains("501: This store knows no groupBy"), refusal);
        }
    }

    @Test
    void sendsEachBackendOnlyItsShapes() {
        try (TestServer people = TestServer.answering(200, "[]");
                TestServer metrics = TestServer.answering(200, "[]")) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(people.url(), "for-people"));
            LinkedStorage.setDatasetForShapes(new RemoteDataset(metrics.url(), "for-metrics"), Metric_.SHAPE);
            NAMES.exec();
            Metric_.select(m -> m.score).exec();
            NAMES.execAsync().join();
            List<TestServer.Request> toPeople = queries(people);
            List<TestServer.Request> toMetrics = queries(metrics);
            assertEquals(2, toPeople.size());
            assertEquals(1, toMetrics.size());
            assertTrue(toPeople.stream()
                    .allMatch(one -> one.body().contains("/Person\"")
                            && one.headers().get("authorization").equals("Bearer for-people")));
            assertTrue(toMetrics.get(0).body().contains("/Metric\""));
            assertEquals("Bearer for-metrics", toMetrics.get(0).headers().get("authorization"));
        }
    }

    /** Without the question whether the server is there, which goes on beside the queries. */
    private static List<TestServer.Request> queries(TestServer server) {
        return server.requests.stream()
                .filter(one -> !one.path().endsWith("/ping"))
                .toList();
    }

    @Test
    void neverShowsTheToken() {
        List<String> said = new ArrayList<>();
        try (TestServer server = new TestServer(request -> new Answer(
                500, Map.of(), "{\"error\":\"bad header: " + request.headers().get("authorization") + "\"}"))) {
            RemoteDataset dataset = new RemoteDataset(server.url(), TOKEN);
            said.add(dataset.toString());
            said.add(LinkedStorage.name(dataset));
            for (Throwable e = assertThrows(RemoteDatasetException.class, () -> NAMES.exec(dataset));
                    e != null;
                    e = e.getCause()) {
                said.add(e.toString());
            }
            said.add(assertThrows(CompletionException.class, () -> NAMES.execAsync(dataset)
                            .join())
                    .toString());
        }
        said.add(assertThrows(
                        RemoteDatasetUnreachableException.class,
                        () -> NAMES.exec(new RemoteDataset(TestServer.closedUrl(), TOKEN)))
                .toString());
        said.add(assertThrows(
                        IllegalArgumentException.class, () -> new RemoteDataset("https://a.example", TOKEN + "\nx"))
                .toString());
        said.add(assertThrows(
                        IllegalArgumentException.class, () -> new RemoteDataset("https://me:" + TOKEN + "@a.example"))
                .toString());
        said.forEach(text -> assertFalse(text.contains(TOKEN), text));
    }

    @Test
    void neverSendsAWriteAgain() {
        AtomicInteger seen = new AtomicInteger();
        try (TestServer server = new TestServer(request -> {
            seen.incrementAndGet();
            return null;
        })) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            RemoteDatasetException lost =
                    assertThrows(RemoteDatasetUnreachableException.class, () -> Person_.create(p -> p.name("Moa"))
                            .exec(dataset));
            assertEquals(0, lost.status());
            assertTrue(lost.getMessage().contains("may have been carried out"), lost.getMessage());
            assertEquals(1, seen.get());
        }
    }

    @Test
    void neverSendsAWriteAgainOnALineThatWasOpen() {
        AtomicInteger seen = new AtomicInteger();
        try (TestServer server = new TestServer(request -> seen.incrementAndGet() == 1
                ? new Answer(200, Map.of("connection", "keep-alive"), "{\"id\":\"urn:p1\"}")
                : null)) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            Person_.create(p -> p.name("Moa")).exec(dataset);
            assertThrows(RemoteDatasetUnreachableException.class, () -> Person_.create(p -> p.name("Jinx"))
                    .exec(dataset));
            assertEquals(2, seen.get());
        }
    }

    @Test
    void neverShowsWhatTheApplicationSaysAboutItsUser() {
        try (TestServer server = new TestServer(request -> new Answer(
                500,
                Map.of(),
                "{\"error\":\"bad proof " + request.headers().get("dpop") + " and "
                        + request.headers().get("x-user").split(" ")[1] + "\"}"))) {
            RemoteDataset dataset = RemoteDataset.builder(server.url())
                    .headers(address -> Map.of("DPoP", "pr00f-1", "x-user", "Bearer us3r-1"))
                    .build();
            RemoteDatasetException refused = assertThrows(RemoteDatasetException.class, () -> NAMES.exec(dataset));
            assertEquals("bad proof … and …", refused.detail());
            assertFalse(refused.toString().contains("pr00f-1"), refused::toString);
            assertFalse(refused.toString().contains("us3r-1"), refused::toString);
        }
    }

    @Test
    void countsTheTimeOfTheHeaders() {
        try (TestServer server = TestServer.answering(200, "[]")) {
            RemoteDataset dataset = RemoteDataset.builder(server.url())
                    .timeout(Duration.ofMillis(50))
                    .headers(address -> {
                        sleep(100);
                        return Map.of();
                    })
                    .build();
            String problem = assertThrows(RemoteDatasetUnreachableException.class, () -> NAMES.exec(dataset))
                    .getMessage();
            assertTrue(problem.contains("nothing was sent"), problem);
            assertEquals(List.of(), server.requests);
        }
    }

    @Test
    void showsNoControlCharactersOfTheServer() {
        for (String error : List.of("{\"error\":\"a\\u001b[2J\\r\\nb\",\"code\":\"c\\n\"}", "a\u001b[2J\r\nb")) {
            try (TestServer server = TestServer.answering(500, error)) {
                String problem = assertThrows(
                                RemoteDatasetException.class, () -> NAMES.exec(new RemoteDataset(server.url())))
                        .getMessage();
                assertTrue(problem.contains("a [2J b"), problem);
                assertTrue(problem.chars().noneMatch(Character::isISOControl), problem);
            }
        }
        try (TestServer server = TestServer.answering(200, "{\"id\":\"urn:a\\u001b[2J\",\"name\":\"Moa\"}")) {
            String problem = assertThrows(
                            AnswerException.class,
                            () -> Person_.select(p -> p.name).forId("urn:p1").exec(new RemoteDataset(server.url())))
                    .getMessage();
            assertTrue(problem.chars().noneMatch(Character::isISOControl), problem);
        }
    }

    @Test
    void hidesATokenThatIsCutOffOrInTheCode() {
        String error = "x".repeat(995) + TOKEN;
        try (TestServer server =
                TestServer.answering(500, "{\"code\":\"" + TOKEN + "\",\"error\":\"" + error + "\"}")) {
            RemoteDatasetException refused = assertThrows(
                    RemoteDatasetException.class, () -> NAMES.exec(new RemoteDataset(server.url(), TOKEN)));
            for (String said : List.of(refused.getMessage(), refused.code(), refused.detail())) {
                assertFalse(said.contains(TOKEN.substring(0, 4)), said);
            }
        }
    }

    @Test
    void refusesHeadersThatCannotBeSent() {
        try (TestServer server = TestServer.answering(200, "[]")) {
            Map<String, String> empty = new HashMap<>();
            empty.put("x-user", null);
            for (Map<String, String> wrong : List.of(
                    empty,
                    Map.of("x user", "secret-9"),
                    Map.of("Host", "secret-9"),
                    Map.of("Transfer-Encoding", "secret-9"),
                    Map.of("x-user", "secret-9\n"))) {
                RemoteDataset dataset = RemoteDataset.builder(server.url())
                        .headers(address -> wrong)
                        .build();
                String problem = assertThrows(IllegalArgumentException.class, () -> NAMES.exec(dataset))
                        .getMessage();
                assertTrue(problem.contains(wrong.keySet().iterator().next()), problem);
                assertFalse(problem.contains("secret-9"), problem);
            }
            assertEquals(List.of(), server.requests);
        }
    }

    @Test
    void takesNoHalfAnswerForAnEmptyOne() {
        for (String cut : List.of("HTTP/1.1 200 OK\r\ncontent-len", "HTTP/1.1 200 OK\r\n", "HTTP/1.1 20")) {
            try (TestServer server = TestServer.answering(0, cut)) {
                RemoteDataset dataset = new RemoteDataset(server.url());
                assertThrows(RemoteDatasetUnreachableException.class, () -> dataset.commit("tx-1"), cut);
                assertThrows(RemoteDatasetUnreachableException.class, () -> NAMES.exec(dataset), cut);
            }
        }
        try (TestServer server = TestServer.answering(200, "")) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            assertThrows(
                    RemoteDatasetException.class,
                    () -> Person_.select().forId("urn:p1").exec(dataset));
        }
        try (TestServer server = TestServer.answering(200, "null")) {
            assertTrue(Person_.select()
                    .forId("urn:p1")
                    .exec(new RemoteDataset(server.url()))
                    .isEmpty());
        }
    }

    @ParameterizedTest
    @CsvSource({
        "0, ''",
        "502, ''",
        "408, ''",
        "524, ''",
        "504, '{\"error\":\"gateway\"}'",
        "503, '<html>Service Unavailable</html>'",
        "503, ''",
        "500, '{}'",
        "500, '\"Internal Server Error\"'",
        "200, ''",
        "200, '<html>'",
        "0, 'HTTP/1.1 200 OK\r\ncon'"
    })
    void saysThatTheOutcomeOfACommitIsNotKnown(int status, String body) {
        try (TestServer server = new TestServer(request -> request.path().endsWith("/ping")
                ? new Answer(200, Map.of(), "{\"supports\":[\"transactions\"]}")
                : request.path().endsWith("/beginTransaction")
                        ? new Answer(200, Map.of(), "\"tx-1\"")
                        : request.path().endsWith("/createQuery")
                                ? new Answer(200, Map.of(), "{\"id\":\"urn:p1\"}")
                                : request.path().endsWith("/commit")
                                        ? new Answer(status, Map.of(), body)
                                        : new Answer(200, Map.of(), "null"))) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            Transaction transaction = LinkedStorage.begin();
            Person_.create(p -> p.name("Moa")).exec(transaction);
            String problem = assertThrows(IllegalStateException.class, transaction::commit)
                    .getMessage();
            assertTrue(problem.contains("is not known"), problem);
            assertEquals(Transaction.State.UNKNOWN, transaction.state());
            transaction.rollback();
            assertEquals(Transaction.State.UNKNOWN, transaction.state());
            assertTrue(assertThrows(TransactionEndedException.class, transaction::commit)
                    .getMessage()
                    .contains("may or may not have been committed"));
        }
    }

    @Test
    void saysThatShapesCannotBeSyncedOneByOneThroughAServer() {
        try (TestServer server = new TestServer(request -> request.body().contains("keepIncoming")
                ? new Answer(400, Map.of(), "{\"error\":\"keepIncoming is not allowed\"}")
                : new Answer(200, Map.of(), "[]"))) {
            ShapeSync.Task task = ShapeSync.to(new RemoteDataset(server.url())).one(Topic_.SHAPE);
            String problem =
                    assertThrows(RemoteDatasetException.class, task::run).getMessage();
            assertTrue(problem.contains("ShapeSync cannot write through one"), problem);
        }
    }

    @Test
    void takesNoTokenToAnotherServer() {
        try (TestServer other = TestServer.answering(200, "[]");
                TestServer server =
                        new TestServer(request -> new Answer(307, Map.of("location", other.url() + "/x"), ""))) {
            RemoteDatasetException refused = assertThrows(
                    RemoteDatasetException.class, () -> NAMES.exec(new RemoteDataset(server.url(), TOKEN)));
            assertEquals(307, refused.status());
            assertEquals(List.of(), other.requests);
        }
    }

    @Test
    void waitsNoLongerThanItMay() {
        try (TestServer silent = new TestServer(request -> {
                    sleep(2000);
                    return null;
                });
                TestServer stuck =
                        new TestServer(request -> new Answer(200, Map.of("content-length", "100"), "[", true, false))) {
            for (String url : List.of(silent.url(), stuck.url())) {
                RemoteDataset dataset = RemoteDataset.builder(url)
                        .timeout(Duration.ofMillis(300))
                        .build();
                RuntimeException late = assertTimeoutPreemptively(
                        Duration.ofSeconds(5),
                        () -> assertThrows(RemoteDatasetUnreachableException.class, () -> NAMES.exec(dataset)));
                assertTrue(late.getMessage().contains("no answer within 300 ms"), late.getMessage());
            }
        }
    }

    private static void sleep(long milliseconds) {
        try {
            Thread.sleep(milliseconds);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    @Test
    void readsNoMoreThanItMay() {
        try (TestServer server = TestServer.answering(200, "[" + " ".repeat(5000) + "]")) {
            RemoteDataset dataset =
                    RemoteDataset.builder(server.url()).longestAnswer(1000).build();
            String problem = assertThrows(RemoteDatasetException.class, () -> NAMES.exec(dataset))
                    .getMessage();
            assertTrue(problem.contains("longer than 1000 bytes"), problem);
        }
    }

    @Test
    void survivesAnAnswerNestedWithoutEnd() {
        try (TestServer server = TestServer.answering(200, "[".repeat(200_000))) {
            RemoteDatasetException refused =
                    assertThrows(RemoteDatasetException.class, () -> NAMES.exec(new RemoteDataset(server.url())));
            assertTrue(refused.getMessage().contains("nested deeper than 250"), refused.getMessage());
        }
    }

    @Test
    void namesTheFieldThatDoesNotFit() {
        try (TestServer server = TestServer.answering(200, "[{\"id\":\"urn:p1\",\"name\":5,\"birthDate\":5}]")) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            AnswerException misfit = assertThrows(AnswerException.class, () -> Person_.select(p -> p.birthDate)
                    .exec(dataset));
            assertEquals("birthDate", misfit.field());
            // The shape states no datatype for the name, so the method of the interface finds out.
            Person person = NAMES.exec(dataset).get(0);
            assertEquals(
                    "name", assertThrows(AnswerException.class, person::name).field());
        }
    }

    @Test
    void asksForHeadersEachTime() {
        AtomicInteger proofs = new AtomicInteger();
        try (TestServer server = TestServer.answering(200, "null")) {
            RemoteDataset dataset = RemoteDataset.builder(server.url())
                    .headers(address -> Map.of("DPoP", address.getPath() + "#" + proofs.incrementAndGet()))
                    .build();
            assertEquals(Optional.empty(), Person_.select().forId("urn:p1").exec(dataset));
            assertEquals(Optional.empty(), Person_.select().forId("urn:p1").exec(dataset));
            assertEquals(
                    List.of("/call/@_linked/server/readQuery#1", "/call/@_linked/server/readQuery#2"),
                    server.requests.stream()
                            .map(one -> one.headers().get("dpop"))
                            .toList());
        }
    }

    /** The JDK repeats a status line that it cannot read, and there may be anything in it. */
    @Test
    void keepsSecretsAndControlsOutOfABrokenAnswer() {
        try (TestServer server = new TestServer(request -> new Answer(
                0, Map.of(), "HTTP/1.1 abc " + request.headers().get("x-user") + "\u001b[31m red\r\n\r\n"))) {
            RemoteDataset dataset = RemoteDataset.builder(server.url())
                    .headers(address -> Map.of("X-User", "alice-s3cret"))
                    .build();
            for (Supplier<?> way : List.<Supplier<?>>of(
                    () -> NAMES.exec(dataset), () -> NAMES.execAsync(dataset).join())) {
                Throwable problem = assertThrows(RuntimeException.class, way::get);
                while (problem != null) {
                    assertFalse(problem.toString().contains("alice"), problem.toString());
                    assertTrue(problem.toString().chars().noneMatch(c -> c < ' '), problem.toString());
                    problem = problem.getCause();
                }
            }
        }
    }

    @Test
    void refusesAHeaderThatWouldArriveAsAnother() {
        try (TestServer server = TestServer.answering(200, "[]")) {
            RemoteDataset dataset = RemoteDataset.builder(server.url())
                    .headers(address -> Map.of("X-User", "Zo\u00eb"))
                    .build();
            String problem = assertThrows(IllegalArgumentException.class, () -> NAMES.exec(dataset))
                    .getMessage();
            assertTrue(problem.contains("X-User") && !problem.contains("Zo"), problem);
            assertEquals(0, server.requests.size());
        }
    }

    @Test
    void knowsThatNothingWasSent() {
        RemoteDataset nobody = new RemoteDataset(TestServer.closedUrl());
        for (RemoteDatasetException refused : List.of(
                assertThrows(RemoteDatasetUnreachableException.class, () -> Person_.create(p -> p.name("Moa"))
                        .exec(nobody)),
                (RemoteDatasetException)
                        assertThrows(CompletionException.class, () -> Person_.create(p -> p.name("Moa"))
                                        .execAsync(nobody)
                                        .join())
                                .getCause())) {
            assertFalse(refused.mayHaveBeenDone());
            assertTrue(refused.getMessage().endsWith("): the connection was refused"), refused.getMessage());
        }
        try (TestServer server = new TestServer(request -> null)) {
            assertTrue(assertThrows(RemoteDatasetException.class, () -> Person_.create(p -> p.name("Moa"))
                            .exec(new RemoteDataset(server.url())))
                    .mayHaveBeenDone());
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"false", "true", "{\"ok\":true}", "\"t-1\"", ""})
    void doesNotKnowWhatAnotherAnswerToACommitMeans(String answer) {
        try (TestServer server = new TestServer(request -> new Answer(
                200,
                Map.of(),
                request.path().endsWith("ping")
                        ? "{\"supports\":[\"transactions\"]}"
                        : request.path().endsWith("beginTransaction")
                                ? "\"t-1\""
                                : request.path().endsWith("commit") ? answer : "{\"id\":\"urn:p1\"}"))) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            Transaction transaction = LinkedStorage.begin();
            Person_.create(p -> p.name("Moa")).exec(transaction);
            assertThrows(IllegalStateException.class, transaction::commit);
            assertEquals(Transaction.State.UNKNOWN, transaction.state());
        }
    }

    /** Only an error in the words of the server says that nothing was done. */
    @Test
    void believesTheServerWhenItRefuses() {
        for (String body : List.of("{\"error\":\"The store is busy\"}", "<html>busy</html>")) {
            boolean ofTheServer = body.startsWith("{");
            try (TestServer server = TestServer.answering(503, body)) {
                RemoteDatasetException problem =
                        assertThrows(RemoteDatasetException.class, () -> Person_.create(p -> p.name("Moa"))
                                .exec(new RemoteDataset(server.url())));
                assertEquals(!ofTheServer, problem.mayHaveBeenDone());
                assertEquals(!ofTheServer, problem.getMessage().contains("read it back"), problem.getMessage());
            }
        }
    }

    /** Also when the code catches what went wrong: a transaction without one of its writes is not what was asked for. */
    @Test
    void doesNotCommitWithoutARefusedWrite() {
        List<Function<Transaction, Object>> refused = List.of(
                tx -> Person_.create(p -> p.name("Moa").bestFriend(Dog_.data().guardDogLevel(1)))
                        .exec(tx),
                tx -> Person_.create(p -> p.name("Moa").add("name")).exec(tx),
                tx -> Person_.create(p -> p.bestFriend(Linked.iri("unknown:moa")))
                        .exec(tx),
                tx -> Person_.update(p -> p.name("Moa")).forId("unknown:moa").exec(tx),
                tx -> Person_.update(p -> p.set("none", 1)).forAll().exec(tx),
                tx -> Person_.upsert(p -> p.set("none", 1)).forId("urn:a").exec(tx),
                tx -> Person_.delete("unknown:moa").exec(tx),
                tx -> Person_.delete(List.of()).exec(tx),
                tx -> Person_.deleteWhere(p -> p.name.eq((String) null)).exec(tx));
        for (int i = 0; i < refused.size(); i++) {
            Function<Transaction, Object> write = refused.get(i);
            try (TestServer server = inTransactions()) {
                LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
                TransactionEndedException problem = assertThrows(
                        TransactionEndedException.class,
                        () -> LinkedStorage.transaction(tx -> {
                            Person_.create(p -> p.name("Moa")).exec(tx);
                            assertThrows(RuntimeException.class, () -> write.apply(tx));
                            assertEquals(Transaction.State.ROLLED_BACK, tx.state());
                        }),
                        "write " + i);
                assertTrue(problem.getCause() instanceof RuntimeException, problem::getMessage);
                Transaction own = LinkedStorage.begin();
                assertThrows(RuntimeException.class, () -> write.apply(own));
                assertThrows(TransactionEndedException.class, own::commit);
                assertEquals(
                        List.of(),
                        server.requests.stream()
                                .filter(request -> request.path().endsWith("/commit"))
                                .toList());
            }
        }
    }

    /** What is wrong says so once, wherever the write is used. */
    @Test
    void sendsNoRefusedWrite() {
        try (TestServer server = TestServer.answering(200, "null")) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            Mutation<?> write = Person_.create(p -> p.name("Moa").set("none", 1));
            assertThrows(IllegalArgumentException.class, write::toJson);
            assertThrows(IllegalArgumentException.class, () -> write.exec(dataset));
            assertThrows(IllegalArgumentException.class, () -> write.inTransaction("t-1")
                    .toJson());
            assertTrue(
                    assertThrows(CompletionException.class, () -> write.execAsync(dataset)
                                            .join())
                                    .getCause()
                            instanceof IllegalArgumentException);
            assertEquals(List.of(), server.requests);
        }
    }

    private static TestServer inTransactions() {
        return new TestServer(request -> new Answer(
                200,
                Map.of(),
                request.path().endsWith("ping")
                        ? "{\"supports\":[\"transactions\"]}"
                        : request.path().endsWith("beginTransaction")
                                ? "\"t-1\""
                                : request.path().endsWith("createQuery") ? "{\"id\":\"urn:p1\"}" : "null"));
    }

    /** In a dataset without transactions a write stays, and the state must not say that it was taken back. */
    @Test
    void doesNotCallAKeptWriteRolledBack() {
        try (TestServer server = TestServer.answering(200, "{\"id\":\"urn:p1\"}")) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            Transaction written = LinkedStorage.begin();
            Person_.create(p -> p.name("Moa")).exec(written);
            written.rollback();
            written.rollback();
            assertEquals(Transaction.State.FAILED, written.state());
            assertTrue(assertThrows(TransactionEndedException.class, () -> Person_.create(p -> p.name("Moa"))
                            .exec(written))
                    .getMessage()
                    .contains("RemoteDataset, where what it wrote stays"));

            Transaction unread = LinkedStorage.begin();
            assertThrows(
                    AnswerException.class,
                    () -> Person_.create(p -> p.withId("urn:p2").name("Moa")).exec(unread));
            assertEquals(Transaction.State.FAILED, unread.state());

            Transaction empty = LinkedStorage.begin();
            assertThrows(AnswerException.class, () -> NAMES.exec(empty));
            assertEquals(Transaction.State.ROLLED_BACK, empty.state());
        }
    }

    /** It waits for the network, and a monitor would hold on to what carries a virtual thread. */
    @Test
    void holdsNoMonitorWhileItWaits() {
        List<Boolean> held = Collections.synchronizedList(new ArrayList<>());
        try (TestServer server = new TestServer(request -> {
            held.add(Stream.of(ManagementFactory.getThreadMXBean().dumpAllThreads(true, false))
                    .filter(thread -> thread.getThreadName().equals("asks"))
                    .flatMap(thread -> Stream.of(thread.getLockedMonitors()))
                    .anyMatch(monitor -> monitor.getClassName().startsWith("cm.linked")));
            return new Answer(
                    200,
                    Map.of(),
                    request.path().endsWith("ping")
                            ? "{\"supports\":[\"transactions\"]}"
                            : request.path().endsWith("beginTransaction")
                                    ? "\"t-1\""
                                    : request.path().endsWith("commit") ? "null" : "{\"id\":\"urn:p1\"}");
        })) {
            LinkedStorage.setDatasetForShapes(new RemoteDataset(server.url()), Person_.SHAPE);
            Thread thread = new Thread(
                    () -> LinkedStorage.transaction(
                            tx -> Person_.create(p -> p.name("Moa")).exec(tx)),
                    "asks");
            thread.start();
            assertTimeoutPreemptively(Duration.ofSeconds(20), () -> thread.join());
            assertEquals(List.of(false, false, false, false), held);
        } finally {
            LinkedStorage.unsetDatasetForShape(Person_.SHAPE);
        }
    }

    @Test
    void refusesQueriesOnceItIsClosed() {
        try (TestServer server = TestServer.answering(200, "[]")) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            NAMES.exec(dataset);
            dataset.close();
            dataset.close();
            assertTrue(assertThrows(IllegalStateException.class, () -> NAMES.exec(dataset))
                    .getMessage()
                    .contains("was closed"));
            assertEquals(1, server.requests.size());
        }
    }

    @Test
    void runsATransactionOnOneServer() {
        try (TestServer server = new TestServer(request -> new Answer(
                200,
                Map.of(),
                request.path().endsWith("ping")
                        ? "{\"supports\":[\"transactions\"]}"
                        : request.path().endsWith("beginTransaction")
                                ? "\"t-1\""
                                : request.path().endsWith("commit") ? "null" : "{\"id\":\"urn:p1\"}"))) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            LinkedStorage.transaction(tx -> Person_.create(p -> p.name("Moa")).exec(tx));
            List<TestServer.Request> sent = queries(server);
            assertEquals(3, sent.size());
            assertTrue(sent.get(1).body().contains("\"txId\":\"t-1\""));
            assertEquals("{\"args\":[\"t-1\"]}", sent.get(2).body());
            assertTrue(sent.get(2).path().endsWith("/commit"));
        }
    }

    /** Whatever interrupts the thread of a transaction, nothing is committed without what was left out. */
    @Test
    void rollsBackInAThreadThatIsInterrupted() {
        AtomicInteger creates = new AtomicInteger();
        Thread here = Thread.currentThread();
        try (TestServer server = new TestServer(request -> {
            if (request.path().endsWith("createQuery") && creates.incrementAndGet() == 2) {
                here.interrupt();
                sleep(300);
            }
            return new Answer(
                    200,
                    Map.of(),
                    request.path().endsWith("ping")
                            ? "{\"supports\":[\"transactions\"]}"
                            : request.path().endsWith("beginTransaction")
                                    ? "\"t-1\""
                                    : request.path().endsWith("commit") ? "null" : "{\"id\":\"urn:p1\"}");
        })) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            Query<Person> create = Person_.create(p -> p.name("Moa"));
            Transaction during = LinkedStorage.begin();
            create.exec(during);
            assertThrows(RemoteDatasetUnreachableException.class, () -> create.exec(during));
            assertTrue(Thread.interrupted());
            assertEquals(Transaction.State.ROLLED_BACK, during.state());
            assertTrue(server.requests.get(server.requests.size() - 1).path().endsWith("/rollback"));
            assertThrows(TransactionEndedException.class, during::commit);

            Transaction before = LinkedStorage.begin();
            create.exec(before);
            here.interrupt();
            String problem =
                    assertThrows(IllegalStateException.class, before::commit).getMessage();
            assertTrue(Thread.interrupted());
            assertTrue(problem.contains("was not committed"), problem);
            assertEquals(Transaction.State.ROLLED_BACK, before.state());
            assertTrue(server.requests.get(server.requests.size() - 1).path().endsWith("/rollback"));

            here.interrupt();
            int sent = server.requests.size();
            problem = assertThrows(RemoteDatasetUnreachableException.class, create::exec)
                    .getMessage();
            assertTrue(Thread.interrupted());
            assertTrue(problem.contains("was not sent"), problem);
            assertEquals(sent, server.requests.size());
        } finally {
            Thread.interrupted();
        }
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "a.example",
                "ftp://a.example",
                "https://",
                "https://a.example/?x=1",
                "https://a b",
                "file:///etc"
            })
    void refusesWhatIsNoAddress(String url) {
        String problem = assertThrows(IllegalArgumentException.class, () -> new RemoteDataset(url))
                .getMessage();
        assertTrue(problem.startsWith("The url of a data server"), problem);
    }

    @Test
    void passesTheFailureOn() {
        try (TestServer server = TestServer.answering(403, "{\"error\":\"not yours\",\"code\":\"no-access\"}")) {
            CompletionException late =
                    assertThrows(CompletionException.class, () -> NAMES.execAsync(new RemoteDataset(server.url()))
                            .join());
            RemoteDatasetException cause = assertInstanceOf(RemoteDatasetUnauthorizedException.class, late.getCause());
            assertEquals("no-access", cause.code());
        }
    }
}
