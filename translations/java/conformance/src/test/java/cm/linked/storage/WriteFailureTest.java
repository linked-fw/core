package cm.linked.storage;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.conformance.TestServer;
import cm.linked.conformance.TestServer.Answer;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.graph.DraftGraph_;
import cm.linked.query.GraphQueryException;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;

/** Whether a failure tells code that a write may have been carried out, out of a transaction too. */
class WriteFailureTest {

    private static final Answer PAGE = new Answer(503, Map.of(), "<html>");
    private static final Answer REFUSAL = new Answer(503, Map.of(), "{\"error\":\"busy\"}");
    private static final Answer DONE = new Answer(200, Map.of(), "null");

    @AfterEach
    void clear() {
        LinkedStorage.setDefaultDataset(null);
        LinkedStorage.unsetDatasetForShape(Metric_.SHAPE);
    }

    private static TestServer server(boolean transactions, Answer write, Answer commit) {
        return new TestServer(request -> {
            String path = request.path();
            if (path.endsWith("ping")) {
                return new Answer(200, Map.of(), transactions ? "{\"supports\":[\"transactions\"]}" : "{}");
            } else if (path.endsWith("beginTransaction")) {
                return new Answer(200, Map.of(), "\"t-1\"");
            } else if (path.endsWith("commit")) {
                return commit;
            }
            return path.endsWith("rollback") ? DONE : write;
        });
    }

    private static final Answer CREATED = new Answer(200, Map.of(), "{\"id\":\"urn:p1\"}");

    private static void create(Transaction tx) {
        Person_.create(p -> p.name("Moa")).exec(tx);
    }

    /** What a program does with any failure. */
    private static boolean mayHaveBeenDone(Executable code) {
        return assertThrows(RuntimeException.class, code) instanceof WriteFailure failure && failure.mayHaveBeenDone();
    }

    @Test
    void isToldByACommit() {
        try (TestServer server = server(true, CREATED, PAGE)) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            Transaction transaction = LinkedStorage.begin();
            create(transaction);
            assertTrue(assertThrows(CommitException.class, transaction::commit).mayHaveBeenDone());
            // This one is not sent.
            assertFalse(mayHaveBeenDone(transaction::commit));
            // There is nothing left to roll back, and that says nothing of what was written.
            transaction.rollback();
            assertEquals(Transaction.State.UNKNOWN, transaction.state());
            // This one was not sent.
            assertFalse(mayHaveBeenDone(() -> create(transaction)));
            assertTrue(mayHaveBeenDone(() -> LinkedStorage.transaction(WriteFailureTest::create)));
        }
        try (TestServer server = server(true, CREATED, REFUSAL)) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            Transaction transaction = LinkedStorage.begin();
            create(transaction);
            assertFalse(mayHaveBeenDone(transaction::commit));
            assertEquals(Transaction.State.ROLLED_BACK, transaction.state());
            assertFalse(mayHaveBeenDone(transaction::commit));
            assertFalse(mayHaveBeenDone(() -> LinkedStorage.transaction(WriteFailureTest::create)));
        }
    }

    @Test
    void isToldWhenAnotherDatasetCommitted() {
        for (Answer answer : new Answer[] {PAGE, REFUSAL}) {
            try (TestServer first = server(true, CREATED, DONE);
                    TestServer second = server(true, CREATED, answer)) {
                LinkedStorage.setDefaultDataset(new RemoteDataset(first.url()));
                LinkedStorage.setDatasetForShapes(new RemoteDataset(second.url()), Metric_.SHAPE);
                Transaction transaction = LinkedStorage.begin();
                create(transaction);
                Metric_.create(m -> m.count(1)).exec(transaction);
                CommitException problem = assertThrows(CommitException.class, transaction::commit);
                assertEquals(answer == PAGE, problem.mayHaveBeenDone());
                assertEquals(Transaction.State.FAILED, transaction.state());
            }
        }
    }

    /** A write in a transaction needs a commit to stay; without transactions it does not. */
    @Test
    void isToldOfAWriteInATransaction() {
        for (boolean transactions : new boolean[] {true, false}) {
            try (TestServer server = server(transactions, PAGE, DONE)) {
                LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
                assertEquals(!transactions, mayHaveBeenDone(() -> LinkedStorage.transaction(WriteFailureTest::create)));
                // Also when its code goes on.
                RuntimeException ended = assertThrows(
                        TransactionEndedException.class,
                        () -> LinkedStorage.transaction(tx -> assertThrows(RuntimeException.class, () -> create(tx))));
                assertEquals(!transactions, ((WriteFailure) ended).mayHaveBeenDone());
                // And when its code throws something of its own.
                RuntimeException own = assertThrows(
                        RuntimeException.class,
                        () -> LinkedStorage.transaction(tx -> {
                            assertThrows(RuntimeException.class, () -> create(tx));
                            throw new IllegalArgumentException("Too bad");
                        }));
                assertEquals(!transactions, own instanceof WriteFailure failure && failure.mayHaveBeenDone());
                assertTrue(own.getMessage().startsWith("Too bad"), own.getMessage());
                assertInstanceOf(IllegalArgumentException.class, transactions ? own : own.getCause());
            }
        }
    }

    @Test
    void saysWhatTheFirstErrorWas() {
        try (TestServer server = server(true, CREATED, new Answer(200, Map.of(), ""))) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            Transaction refused = LinkedStorage.begin();
            String first = assertThrows(RuntimeException.class, () -> Person_.create(p -> p.set("none", 1))
                            .exec(refused))
                    .getMessage();
            for (Executable next : new Executable[] {
                refused::commit,
                () -> create(refused),
                () -> LinkedStorage.transaction(
                        tx -> assertThrows(RuntimeException.class, () -> Person_.create(p -> p.set("none", 1))
                                .exec(tx)))
            }) {
                String said =
                        assertThrows(TransactionEndedException.class, next).getMessage();
                assertTrue(said.contains(". The first error was: " + first), said);
            }
            Transaction unknown = LinkedStorage.begin();
            create(unknown);
            String said = assertThrows(CommitException.class, unknown::commit).getMessage();
            assertTrue(said.contains("with an empty body. Read what it wrote"), said);
        }
    }

    /** The transaction has not seen the query yet. */
    @Test
    void goesOnAfterAReadThatCannotBeBuilt() {
        try (TestServer server = server(true, CREATED, DONE)) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            LinkedStorage.transaction(tx -> {
                create(tx);
                assertThrows(RuntimeException.class, () -> Person_.select()
                        .where(p -> p.name.eq((String) null))
                        .exec(tx));
                assertEquals(Transaction.State.OPEN, tx.state());
            });
            assertTrue(
                    server.requests.stream().anyMatch(request -> request.path().endsWith("commit")));
        }
    }

    @Test
    void isNotSaidOfARead() {
        try (TestServer server = server(false, PAGE, DONE)) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            assertFalse(mayHaveBeenDone(() -> Person_.select().exec(dataset)));
            assertTrue(mayHaveBeenDone(() -> Person_.deleteAll().exec(dataset)));
        }
    }

    @Test
    void isToldOfAGraph() {
        // A gateway that gave up says nothing about the graph, whatever is in its answer.
        String body = "{\"error\":\"there\",\"code\":\"graph-exists\"}";
        for (int status : new int[] {504, 409}) {
            try (TestServer server = server(false, new Answer(status, Map.of(), body), DONE)) {
                RuntimeException problem = assertThrows(RuntimeException.class, () -> DraftGraph_.delete("urn:graph:a")
                        .exec(new RemoteDataset(server.url())));
                if (status == 504) {
                    assertTrue(assertInstanceOf(RemoteDatasetException.class, problem)
                            .mayHaveBeenDone());
                } else {
                    assertInstanceOf(GraphQueryException.class, problem);
                }
            }
        }
    }
}
