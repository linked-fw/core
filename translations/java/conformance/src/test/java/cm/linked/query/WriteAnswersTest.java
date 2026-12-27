package cm.linked.query;

import static cm.linked.query.Linked.ref;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Prefix;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** What a write is answered with, and what is refused as an answer to another question. */
class WriteAnswersTest {

    @Test
    void readsWhatWasAddedAndRemoved() {
        Person moa = Person_.update(p -> p.addFriends(ref("urn:p2")).removeFriends(ref("urn:p3")))
                .forId("urn:p1")
                .exec(FakeDataset.answering("{\"id\":\"urn:p1\",\"friends\":{\"added\":[{\"id\":\"urn:p2\"}],"
                        + "\"removed\":[{\"id\":\"urn:p3\"}]}}"));
        assertEquals("urn:p1", moa.id());
        Changed friends = (Changed) Row.of(moa).get("friends");
        assertEquals("urn:p2", ((Row) friends.added().get(0)).id());
        assertEquals("urn:p3", ((Row) friends.removed().get(0)).id());
        String problem = assertThrows(IllegalStateException.class, moa::friends).getMessage();
        assertTrue(problem.contains("Read the node to know"), problem);
        assertEquals(
                Map.of("added", List.of(Map.of("id", "urn:p2")), "removed", List.of(Map.of("id", "urn:p3"))),
                Row.of(moa).toMap().get("friends"));

        // What was left out of the answer was nothing.
        Person jinx = Person_.update(p -> p.addFriends(ref("urn:p2")))
                .forId("urn:p1")
                .exec(FakeDataset.answering("{\"id\":\"urn:p1\",\"friends\":{\"added\":[{\"id\":\"urn:p2\"}]}}"));
        assertEquals(List.of(), ((Changed) Row.of(jinx).get("friends")).removed());
    }

    @Test
    void refusesAnAnswerAboutAnotherNode() {
        List<Mutation<?>> writes = List.of(
                Person_.update(p -> p.name("Moa")).forId("urn:p1"),
                Person_.upsert(p -> p.name("Moa")).forId("urn:p1"),
                Person_.create(p -> p.withId("urn:p1").name("Moa")));
        for (Mutation<?> write : writes) {
            write.exec(FakeDataset.answering("{\"id\":\"urn:p1\"}"));
            for (String id : List.of("urn:p2", "")) {
                AnswerException misfit = assertThrows(
                        AnswerException.class, () -> write.exec(FakeDataset.answering("{\"id\":\"" + id + "\"}")));
                assertEquals("id", misfit.field());
            }
        }
    }

    @Test
    void acceptsAPrefixedIdSpelledOut() {
        Prefix.add("ex", "https://data.example.org/");
        Person_.create(p -> p.withId("ex:moa").name("Moa"))
                .exec(FakeDataset.answering("{\"id\":\"https://data.example.org/moa\"}"));
        Person_.create(p -> p.withId("nobody-knows:moa").name("Moa"))
                .exec(FakeDataset.answering("{\"id\":\"https://data.example.org/moa\"}"));
    }

    @Test
    void refusesADeleteOfOtherNodes() {
        Mutation<DeleteResult> two = Person_.delete("urn:p1", "urn:p2");
        String both = "[{\"id\":\"urn:p1\"},{\"id\":\"urn:p2\"}]";
        assertEquals(
                2,
                two.exec(FakeDataset.answering("{\"deleted\":" + both + ",\"count\":2}"))
                        .count());
        for (String wrong : List.of(
                "{\"deleted\":" + both + ",\"count\":0}",
                "{\"deleted\":" + both + ",\"count\":7}",
                "{\"deleted\":[{\"id\":\"urn:p1\"}],\"count\":1}",
                "{\"deleted\":[],\"count\":0}",
                "{\"deleted\":[{\"id\":\"urn:p1\"},{\"id\":\"urn:p3\"}],\"count\":2}")) {
            assertThrows(AnswerException.class, () -> two.exec(FakeDataset.answering(wrong)), wrong);
        }
        // A delete of all is not told what it deleted.
        assertEquals(
                0,
                Person_.deleteAll()
                        .exec(FakeDataset.answering("{\"deleted\":[],\"count\":0}"))
                        .count());
        Person_.delete("urn:p1", "urn:p1")
                .exec(FakeDataset.answering("{\"deleted\":[{\"id\":\"urn:p1\"}],\"count\":1}"));
    }
}
