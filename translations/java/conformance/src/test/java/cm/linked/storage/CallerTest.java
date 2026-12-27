package cm.linked.storage;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.conformance.TestServer;
import cm.linked.conformance.TestServer.Answer;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.Ask;
import cm.linked.query.Query;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Whose token goes with a query: that of the thread that asks, however the query is run. */
class CallerTest {

    /** New threads get the value of the one that makes them, which is not always the one that asks. */
    private static final InheritableThreadLocal<String> USER = new InheritableThreadLocal<>();

    @AfterEach
    void signOut() {
        USER.remove();
        LinkedStorage.setDefaultDataset(null);
        LinkedStorage.unsetDatasetForShape(Metric_.SHAPE);
    }

    private static RemoteDataset dataset(TestServer server) {
        return RemoteDataset.builder(server.url())
                .headers(address -> USER.get() == null ? Map.of() : Map.of("X-User", USER.get()))
                .build();
    }

    private static TestServer server() {
        return new TestServer(request -> {
            sleep();
            return new Answer(
                    200,
                    Map.of(),
                    request.path().endsWith("ping")
                            ? "{\"supports\":[\"transactions\"]}"
                            : request.path().endsWith("beginTransaction")
                                    ? "\"t-1\""
                                    : request.path().endsWith("commit")
                                            ? "null"
                                            : request.path().endsWith("readQuery")
                                                    ? (request.body().contains("\"op\":\"ask\"") ? "false" : "[]")
                                                    : request.path().endsWith("deleteQuery")
                                                            ? "{\"deleted\":[{\"id\":\"urn:p1\"}],\"count\":1}"
                                                            : "{\"id\":\"urn:p1\"}");
        });
    }

    private static void sleep() {
        try {
            Thread.sleep(5);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** Runs the code for two users at the same time, over and over, and returns what each sent. */
    private static void checkEach(TestServer server, Supplier<?> code) throws InterruptedException {
        server.requests.clear();
        CountDownLatch both = new CountDownLatch(2);
        List<Throwable> problems = new ArrayList<>();
        List<Thread> threads = new ArrayList<>();
        for (String user : List.of("alice", "bob")) {
            Thread thread = new Thread(() -> {
                USER.set(user);
                both.countDown();
                try {
                    both.await();
                    for (int i = 0; i < 5; i++) {
                        code.get();
                    }
                } catch (Throwable e) {
                    synchronized (problems) {
                        problems.add(e);
                    }
                }
            });
            threads.add(thread);
            thread.start();
        }
        for (Thread thread : threads) {
            thread.join();
        }
        assertEquals(List.of(), problems);
        List<TestServer.Request> sent = server.requests.stream()
                .filter(one -> !one.path().endsWith("ping"))
                .toList();
        long alice = sent.stream()
                .filter(one -> "alice".equals(one.headers().get("x-user")))
                .count();
        long bob = sent.stream()
                .filter(one -> "bob".equals(one.headers().get("x-user")))
                .count();
        assertTrue(alice > 0);
        assertEquals(alice, bob);
        assertEquals(sent.size(), alice + bob);
    }

    @Test
    void sendsTheTokenOfTheOneWhoAsks() throws InterruptedException {
        try (TestServer server = server()) {
            RemoteDataset dataset = dataset(server);
            dataset.init();
            LinkedStorage.setDefaultDataset(dataset);
            LinkedStorage.setDatasetForShapes(dataset(server), Metric_.SHAPE);
            List<Query<?>> queries = List.of(
                    Person_.select(p -> p.name),
                    Person_.exists("urn:p1"),
                    Ask.forNode(Ref.of("urn:p1")),
                    Person_.create(p -> p.name("Moa")),
                    Person_.update(p -> p.name("Moa")).forId("urn:p1"),
                    Person_.delete("urn:p1"));
            for (Query<?> query : queries) {
                checkEach(server, query::exec);
                checkEach(server, () -> query.execAsync().join());
                checkEach(server, () -> query.exec(dataset));
                checkEach(server, () -> query.execAsync(dataset).join());
            }
            checkEach(
                    server,
                    () -> LinkedStorage.transactionGet(
                            tx -> Person_.delete("urn:p1").exec(tx)));
        }
    }

    /** A thread that was made for Alice may answer Bob later, and has nothing of hers. */
    @Test
    void keepsNothingOfAUserInAThread() {
        List<String> seen = new ArrayList<>();
        FakeDataset waiting = new FakeDataset(query -> {
            seen.add(USER.get());
            assertFalse(Thread.currentThread().getName().equals("main"));
            return "[]";
        });
        USER.set("alice");
        Person_.select().execAsync(waiting).join();
        USER.set("bob");
        Person_.select().execAsync(waiting).join();
        assertNull(seen.get(0));
        assertNull(seen.get(1));
    }

    /** Hundreds of open queries need no threads that wait. */
    @Test
    void waitsOnNoThread() {
        CountDownLatch go = new CountDownLatch(1);
        try (TestServer server = new TestServer(request -> {
            try {
                go.await();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            return new Answer(200, Map.of(), "[]");
        })) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            List<CompletableFuture<?>> open = new ArrayList<>();
            for (int i = 0; i < 40; i++) {
                open.add(Person_.select().execAsync(dataset));
            }
            assertEquals(
                    0,
                    Thread.getAllStackTraces().entrySet().stream()
                            .filter(one -> one.getKey().getName().startsWith("linked-query"))
                            .filter(one -> List.of(one.getValue()).toString().contains("RemoteDataset"))
                            .count());
            go.countDown();
            assertTimeoutPreemptively(
                    Duration.ofSeconds(20), () -> CompletableFuture.allOf(open.toArray(CompletableFuture[]::new))
                            .join());
        }
    }
}
