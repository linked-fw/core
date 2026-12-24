package cm.linked.query;

import static cm.linked.query.Expr.count;
import static cm.linked.query.Linked.fields;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.people.Employee;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Set;
import java.util.TimeZone;
import org.junit.jupiter.api.Test;

/** What the rows of an answer are given as. */
class RowsTest {

    record Friend(Ref id, String name) {}

    record Card(
            String id, String name, Optional<String> hobby, Instant birthDate, Ref bestFriend, List<Friend> friends) {}

    record Wrong(String name, int age) {}

    record OneFriend(Person friends) {}

    record Group(String hobby, int people) {}

    record Level(Integer count) {}

    record Primitive(int count) {}

    record Odd(OptionalInt name) {}

    private static final Select<Person, Person_.Node> CARD = Person_.select(p ->
            fields(p.name, p.hobby, p.birthDate, p.bestFriend(), p.friends().select(f -> f.name)));

    private static final String ANSWER =
            """
            [{"id":"urn:p1","name":"Moa","hobby":null,"birthDate":{"__dt":"1990-05-17T08:30:00.250Z"},
              "bestFriend":{"id":"urn:p2"},"friends":[{"id":"urn:p2","name":"Jinx"}]}]
            """;

    @Test
    void fillsARecord() {
        Card card = CARD.as(Card.class).exec(FakeDataset.answering(ANSWER)).get(0);
        assertEquals(
                new Card(
                        "urn:p1",
                        "Moa",
                        Optional.empty(),
                        Instant.parse("1990-05-17T08:30:00.250Z"),
                        Ref.of("urn:p2"),
                        List.of(new Friend(Ref.of("urn:p2"), "Jinx"))),
                card);
    }

    @Test
    void implementsTheInterface() {
        Person person = CARD.exec(FakeDataset.answering(ANSWER)).get(0);
        assertEquals("urn:p1", person.id());
        assertNull(person.hobby());
        assertEquals("urn:p2", person.bestFriend().id());
        assertEquals(
                List.of("Jinx"), person.friends().stream().map(Person::name).toList());
        // It was not asked, so it is not null and not an empty set.
        String problem =
                assertThrows(IllegalStateException.class, person::nickNames).getMessage();
        assertTrue(problem.contains("'nickNames' was not selected"), problem);
        assertThrows(IllegalStateException.class, () -> person.bestFriend().name());
        // Two reads of one node are equal when they say the same.
        assertEquals(person, CARD.exec(FakeDataset.answering(ANSWER)).get(0));
        assertFalse(person.toString().isEmpty());
    }

    @Test
    void givesRowsByName() {
        Row row = Person_.select(
                        p -> fields(p.name.as("title"), p.hobby.strlen().as("letters")))
                .as(Row.class)
                .exec(FakeDataset.answering("[{\"id\":\"urn:p1\",\"title\":\"Moa\",\"letters\":5}]"))
                .get(0);
        assertEquals(Set.of("title", "letters"), row.keys());
        assertEquals("Moa", row.get("title", String.class));
        assertEquals(5, row.get("letters", int.class));
        assertEquals(new BigDecimal(5), row.get("letters", BigDecimal.class));
        assertThrows(IllegalStateException.class, () -> row.get("name"));
        assertThrows(AnswerException.class, () -> row.get("title", int.class));
        assertThrows(UnsupportedOperationException.class, () -> row.keys().clear());
    }

    @Test
    void fillsARecordForAGroup() {
        List<Group> groups = Person_.select(p -> fields(p.hobby.as("hobby"), count().as("people")))
                .groupBy("hobby")
                .as(Group.class)
                .exec(FakeDataset.answering("[{\"hobby\":\"Chess\",\"people\":2},{\"hobby\":null,\"people\":1}]"));
        assertEquals(List.of(new Group("Chess", 2), new Group(null, 1)), groups);
    }

    /** All of this is known before anything is sent. */
    @Test
    void refusesATypeThatDoesNotFitTheSelect() {
        FakeDataset dataset = FakeDataset.answering("[]");
        List<Query<?>> wrong = List.of(
                CARD.as(Wrong.class),
                CARD.as(OneFriend.class),
                Person_.select(p -> p.name.as("title")),
                Person_.select(p -> fields(p.name, p.hobby.strlen().as("letters"))));
        List<String> hints = List.of("'age'", "List or a Set", "as(Row.class)", "'letters'");
        for (int i = 0; i < wrong.size(); i++) {
            Query<?> query = wrong.get(i);
            String problem = assertThrows(IllegalArgumentException.class, () -> query.exec(dataset))
                    .getMessage();
            assertTrue(problem.contains(hints.get(i)), problem);
        }
        assertEquals(List.of(), dataset.sent);
    }

    @Test
    void saysNoValueOnlyWhereTheTypeCan() {
        FakeDataset dataset = FakeDataset.answering("[{\"id\":\"urn:m1\",\"count\":null}]");
        var counts = Metric_.select(m -> m.count);
        assertEquals(List.of(new Level(null)), counts.as(Level.class).exec(dataset));
        String problem = assertThrows(IllegalStateException.class, () -> counts.as(Primitive.class)
                        .exec(dataset))
                .getMessage();
        assertTrue(problem.contains("'count' of <urn:m1> has no value"), problem);
        assertThrows(AnswerException.class, () -> Person_.select(p -> p.name)
                .as(Odd.class)
                .exec(FakeDataset.answering("[{\"id\":\"urn:p1\",\"name\":\"Moa\"}]")));
    }

    @Test
    void refusesANumberThatIsTooLarge() {
        FakeDataset dataset = FakeDataset.answering("[{\"id\":\"urn:m1\",\"count\":3000000000}]");
        assertThrows(
                AnswerException.class,
                () -> Metric_.select(m -> m.count).as(Primitive.class).exec(dataset));
    }

    /** A row stands for its node, so it can go into the next query. */
    @Test
    void goesIntoTheNextQuery() {
        Employee boss = Employee_.select(e -> e.name)
                .forId("urn:boss")
                .exec(FakeDataset.answering("{\"id\":\"urn:boss\",\"name\":\"Moa\"}"))
                .orElseThrow();
        assertEquals(
                Person_.create(p -> p.name("Jinx").bestFriend(Ref.of("urn:boss")))
                        .toJson(),
                Person_.create(p -> p.name("Jinx").bestFriend(boss)).toJson());
        assertEquals(
                Person_.select()
                        .where(p -> p.bestFriend().eq(Ref.of("urn:boss")))
                        .toJson(),
                Person_.select().where(p -> p.bestFriend().eq(boss)).toJson());
        assertEquals(
                Person_.delete(Ref.of("urn:boss")).toJson(),
                Person_.delete(boss).toJson());
    }

    @Test
    void refusesAComputedValueInsideASubSelect() {
        FakeDataset dataset = FakeDataset.answering("[]");
        Query<?> query = Person_.select(
                        p -> p.friends().select(f -> f.name.strlen().as("letters")))
                .as(Row.class);
        assertThrows(UnsupportedOperationException.class, () -> query.exec(dataset));
        assertEquals(List.of(), dataset.sent);
    }

    @Test
    void refusesARowThatWasNotAskedFor() {
        FakeDataset other = FakeDataset.answering("{\"id\":\"urn:p2\",\"name\":\"Moa\"}");
        String problem = assertThrows(
                        AnswerException.class,
                        () -> Person_.select(p -> p.name).forId("urn:p1").exec(other))
                .getMessage();
        assertTrue(problem.contains("urn:p2"), problem);
    }

    @Test
    void isANodeWhereverOneGoes() {
        FakeDataset dataset = FakeDataset.answering("{\"id\":\"urn:p1\",\"name\":\"Moa\"}");
        Person read = Person_.select(p -> p.name).forId("urn:p1").exec(dataset).orElseThrow();
        Person made = Person_.create(p -> p.name("Moa")).exec(dataset);
        for (Person node : List.of(read, made)) {
            Ref ref = Ref.of("urn:p1");
            assertEquals(
                    Person_.select().forId(ref).toJson(),
                    Person_.select().forId(node).toJson());
            assertEquals(Person_.exists(ref).toJson(), Person_.exists(node).toJson());
            assertEquals(Person_.delete(ref).toJson(), Person_.delete(node).toJson());
            assertEquals(
                    Person_.select().where(p -> p.bestFriend().eq(ref)).toJson(),
                    Person_.select().where(p -> p.bestFriend().eq(node)).toJson());
            assertEquals(
                    Person_.update(p -> p.bestFriend(ref).addFriends(ref))
                            .forId(ref)
                            .toJson(),
                    Person_.update(p -> p.bestFriend(node).addFriends(node))
                            .forId(node)
                            .toJson());
        }
    }

    @Test
    void keepsTheDayInEveryZone() {
        TimeZone before = TimeZone.getDefault();
        try {
            for (String zone : List.of("America/Los_Angeles", "Europe/Amsterdam", "Pacific/Auckland")) {
                TimeZone.setDefault(TimeZone.getTimeZone(zone));
                LocalDate day = LocalDate.of(2024, 7, 1);
                String written = "{\"@date\":\"2024-07-01T00:00:00.000Z\"}";
                ZonedDateTime late = day.atTime(23, 30).atZone(ZoneId.of("America/Los_Angeles"));
                for (String json : List.of(
                        Metric_.create(m -> m.joinedOn(day)).toJson(),
                        Metric_.create(m -> m.set("joinedOn", late)).toJson(),
                        Metric_.create(m -> m.set("joinedOn", late.toOffsetDateTime()))
                                .toJson(),
                        Metric_.select().where(m -> m.joinedOn.eq(day)).toJson())) {
                    assertTrue(json.contains(written), json);
                }
                FakeDataset dataset = FakeDataset.answering(
                        "[{\"id\":\"urn:m1\",\"joinedOn\":{\"__dt\":\"2024-07-01T00:00:00.000Z\"}}]");
                assertEquals(
                        day,
                        Metric_.select(m -> m.joinedOn).exec(dataset).get(0).joinedOn());
            }
        } finally {
            TimeZone.setDefault(before);
        }
    }

    @Test
    void refusesAnswersThatHideAFailure() {
        for (String wrong : new String[] {"{}", "null", "\"\"", "true"}) {
            FakeDataset dataset = FakeDataset.answering(wrong);
            assertThrows(AnswerException.class, () -> Person_.selectAll().exec(dataset), wrong);
            assertThrows(AnswerException.class, () -> Person_.delete("urn:p1").exec(dataset), wrong);
            assertThrows(AnswerException.class, () -> Person_.select().count().exec(dataset), wrong);
        }
        assertThrows(AnswerException.class, () -> Person_.select(p -> fields(p.hobby.as("hobby"), count().as("n")))
                .groupBy("hobby")
                .exec(FakeDataset.answering("[{\"hobby\":\"Chess\"}]")));
    }

    @Test
    void readsDatesBeyondTheYear9999() {
        Instant far = Instant.parse("+12345-06-07T08:09:10Z");
        String json = Person_.create(p -> p.name("Moa").birthDate(far)).toJson();
        String written = json.replaceAll(".*(\\+[0-9-]+T[0-9:.]+Z).*", "$1");
        FakeDataset dataset =
                FakeDataset.answering("[{\"id\":\"urn:p1\",\"birthDate\":{\"__dt\":\"" + written + "\"}}]");
        assertEquals(far, Person_.select(p -> p.birthDate).exec(dataset).get(0).birthDate());
    }
}
