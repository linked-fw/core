package cm.linked.storage;

import static cm.linked.query.Linked.ref;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.conformance.TestServer;
import cm.linked.conformance.TestServer.Answer;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.AnswerException;
import cm.linked.query.Context;
import cm.linked.query.Query;
import cm.linked.query.UnresolvedContextException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletionException;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Who a query is asked for: a data server does not know the contexts of the one who asks. */
class ContextTest {

    /** The user of the request that a thread is for. */
    private static final ThreadLocal<Ref> SESSION = new ThreadLocal<>();

    private static final Context USER = Context.named("user").withValue(SESSION::get);

    @AfterEach
    void signOut() {
        SESSION.remove();
        LinkedStorage.setDefaultDataset(null);
    }

    @Test
    void sendsTheUserOfTheThreadThatAsks() {
        try (TestServer server = TestServer.answering(200, "[]")) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            var friends = Person_.select(p -> p.name).where(p -> p.bestFriend().eq(USER));
            SESSION.set(ref("urn:moa"));
            var moa = friends.execAsync(dataset);
            moa.join();
            SESSION.set(ref("urn:jinx"));
            friends.execAsync(dataset).join();
            friends.exec(dataset);
            assertEquals(3, server.requests.size());
            assertTrue(server.requests.get(0).body().contains("{\"bestFriend\":{\"@id\":\"urn:moa\"}}"));
            assertTrue(server.requests.get(1).body().contains("{\"@id\":\"urn:jinx\"}"));
            assertEquals(server.requests.get(1).body(), server.requests.get(2).body());
            assertTrue(friends.toJson().contains("{\"@ctx\":\"user\"}"));
        }
    }

    @Test
    void looksUpOnceAndMayAskAQueryOfItsOwn() {
        try (TestServer server = TestServer.answering(200, "[]")) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            AtomicInteger looks = new AtomicInteger();
            Context other = Context.named("team").withValue(() -> ref("urn:team"));
            Context user = Context.named("user").withValue(() -> {
                looks.incrementAndGet();
                String own =
                        Person_.select().where(p -> p.bestFriend().eq(other)).toJson();
                assertTrue(own.contains("{\"@ctx\":\"team\"}"), own);
                Person_.select().where(p -> p.bestFriend().eq(other)).exec(dataset);
                return ref("urn:moa");
            });
            Person_.select()
                    .where(p -> p.bestFriend().eq(user).or(p.friends().some(f -> f.eq(user))))
                    .exec(dataset);
            assertEquals(1, looks.get());
            assertEquals(2, server.requests.size());
            assertTrue(server.requests.get(0).body().contains("urn:team"));
            assertFalse(server.requests.get(1).body().contains("@ctx"));
        }
    }

    @Test
    void sendsNothingForNobody() {
        try (TestServer server = TestServer.answering(200, "null")) {
            RemoteDataset dataset = new RemoteDataset(server.url());
            assertNull(Person_.select().where(p -> p.eq(USER)).exec(dataset));
            assertNull(
                    Person_.select().where(p -> p.eq(USER)).execAsync(dataset).join());
            assertEquals(Optional.empty(), Person_.select().forId(USER).exec(dataset));
            assertEquals(0L, Person_.select().forId(USER).count().exec(dataset));
            assertFalse(Person_.exists(USER).exec(dataset));
            var writes = List.<Query<?>>of(
                    Person_.update(p -> p.hobby("Chess")).forId(USER),
                    Person_.update(p -> p.bestFriend(USER)).forId("urn:p1"),
                    Person_.update(p -> p.removeFriends(USER)).forId("urn:p1"),
                    Person_.update(p -> p.hobby("Chess"))
                            .where(p -> p.bestFriend().eq(USER)),
                    Person_.delete(USER),
                    Person_.deleteWhere(p -> p.bestFriend().eq(USER)),
                    Person_.select().where(p -> p.eq(USER)).count());
            for (Query<?> write : writes) {
                assertEquals(
                        "user",
                        assertThrows(UnresolvedContextException.class, () -> write.exec(dataset))
                                .context());
                Throwable late = assertThrows(CompletionException.class, () -> write.execAsync(dataset)
                                .join())
                        .getCause();
                assertEquals(UnresolvedContextException.class, late.getClass());
            }
            assertEquals(0, server.requests.size());

            // From the server itself, null is still no list of rows.
            assertThrows(AnswerException.class, () -> Person_.select().exec(dataset));
        }
    }

    @Test
    void leavesTheTransactionOpen() {
        try (TestServer server = new TestServer(request -> new Answer(
                200,
                Map.of(),
                request.path().endsWith("ping")
                        ? "{\"supports\":[\"transactions\"]}"
                        : request.path().endsWith("beginTransaction")
                                ? "\"t-1\""
                                : request.path().endsWith("commit") ? "null" : "{\"id\":\"urn:p1\"}"))) {
            LinkedStorage.setDefaultDataset(new RemoteDataset(server.url()));
            LinkedStorage.transaction(tx -> {
                assertThrows(
                        UnresolvedContextException.class,
                        () -> Person_.update(p -> p.hobby("Chess")).forId(USER).exec(tx));
                assertEquals(Transaction.State.OPEN, tx.state());
                assertDoesNotThrow(() -> Person_.create(p -> p.name("Moa")).exec(tx));
            });
            assertTrue(server.requests.stream().anyMatch(one -> one.path().endsWith("/commit")));
        }
    }
}
