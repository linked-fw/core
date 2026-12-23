package cm.linked.query;

import static cm.linked.query.Linked.fields;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Prefixes;
import cm.linked.Ref;
import cm.linked.UnknownPrefixException;
import cm.linked.fixtures.people.Person_;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;

/** What the contract cannot show: queries are values, run anywhere, and say what is wrong with them. */
class QueryTest {

    private static String message(Class<? extends RuntimeException> type, Executable query) {
        return assertThrows(type, query).getMessage();
    }

    @Test
    void neverChanges() {
        Select<Person_.Node> names = Person_.select(p -> p.name);
        String before = names.toJson();
        names.where(p -> p.name.eq("Moa"))
                .orderBy(p -> p.name)
                .limit(1)
                .offset(2)
                .minus(p -> p.hobby)
                .from("urn:g")
                .inTransaction("t");
        assertEquals(before, names.toJson());

        Person_.Data moa = Person_.data().name("Moa");
        String created = Person_.create(moa).toJson();
        moa.hobby("Go").withId("urn:moa").addFriends(Ref.of("urn:p2"));
        assertEquals(created, Person_.create(moa).toJson());

        FieldSet fields = FieldSet.of(Person_.SHAPE, "name");
        fields.add("hobby");
        assertEquals(FieldSet.of(Person_.SHAPE, "name").toJson(), fields.toJson());
    }

    @Test
    void copiesTheCollectionsItGets() {
        List<String> names = new ArrayList<>(List.of("Mo"));
        Person_.Data moa = Person_.data().nickNames(names);
        String before = Person_.create(moa).toJson();
        names.add("M");
        assertEquals(before, Person_.create(moa).toJson());
    }

    @Test
    void runsOnAnyDataset() {
        List<String> sent = new ArrayList<>();
        Query query = Person_.select(p -> p.name).limit(1);
        assertEquals("[]", query.run(json -> {
            sent.add(json);
            return "[]";
        }));
        assertEquals(List.of(query.toJson()), sent);
    }

    @Test
    void showsItsJsonWhenPrinted() {
        assertEquals(Person_.count().toJson(), Person_.count().toString());
    }

    @Test
    void tellsConditionsOfBothOrdersApartFromTheOperator() {
        String and = Person_.select()
                .where(p -> p.name.eq("a").and(p.friends().any(f -> f.name.eq("b"))))
                .toJson();
        String or = Person_.select()
                .where(p -> p.name.eq("a").or(p.friends().any(f -> f.name.eq("b"))))
                .toJson();
        assertNotEquals(and, or);
        assertEquals(
                Person_.select()
                        .where(p -> p.friends()
                                .any(f -> f.name.eq("b"))
                                .and(p.hobby.eq("c"))
                                .and(p.name.eq("a")))
                        .toJson(),
                Person_.select()
                        .where(p -> p.name.eq("a")
                                .and(p.friends().any(f -> f.name.eq("b")).and(p.hobby.eq("c"))))
                        .toJson());
    }

    @Test
    void saysWhatIsWrong() {
        assertTrue(message(IllegalArgumentException.class, () -> Person_.select("nme"))
                .contains("nme"));
        assertTrue(
                message(IllegalArgumentException.class, () -> Person_.select().limit(-1))
                        .contains("-1"));
        assertTrue(
                message(IllegalArgumentException.class, () -> Person_.select().from("graph"))
                        .contains("graph"));
        assertTrue(message(UnknownPrefixException.class, () -> Person_.exists("nope:p1"))
                .contains("Prefixes.register"));
        assertTrue(message(IllegalArgumentException.class, () -> Person_.select(p -> fields(p.name, p.hobby))
                        .groupBy("hobby"))
                .contains(".as("));
    }

    @Test
    void refusesWhatWouldBeLost() {
        assertTrue(message(IllegalArgumentException.class, () -> Person_.select()
                        .minus(p -> p.friends().filter(f -> f.name.eq("Moa")).name))
                .contains("any("));
        for (Function<Person_.NodeSet, Condition> lost : List.<Function<Person_.NodeSet, Condition>>of(
                moas -> moas.any(f -> f.hobby.eq("Go")),
                moas -> moas.has(Ref.of("urn:p1")),
                moas -> moas.size().gt(1),
                moas -> moas.hobby.has("Go"),
                moas -> moas.hobby.max().eq("Go"))) {
            assertTrue(message(IllegalArgumentException.class, () -> Person_.select()
                            .where(p -> lost.apply(p.friends().filter(f -> f.name.eq("Moa")))))
                    .contains("would be lost"));
        }
        assertTrue(message(
                        IllegalArgumentException.class,
                        () -> Person_.select(
                                p -> p.friends().select(f -> f.name).orderBy(f -> f.bestFriend().name)))
                .contains("its own properties only"));
        FieldSet length = FieldSet.of(Person_.SHAPE, p -> p.name.length().as("length"));
        FieldSet upper = FieldSet.of(Person_.SHAPE, p -> p.name.upper().as("upper"));
        assertTrue(message(IllegalArgumentException.class, () -> FieldSet.merge(length, upper))
                .contains("one computed field at most"));
        assertTrue(message(IllegalArgumentException.class, () -> length.add(upper))
                .contains("one computed field at most"));
        assertEquals(length.toJson(), FieldSet.merge(length, length).toJson());
    }

    @Test
    void expandsPrefixesInSubjectsOnly() {
        Prefixes.register("people", "https://people.example/");
        assertTrue(Person_.exists("people:moa").toJson().contains("https://people.example/moa"));
        assertEquals(Ref.of("https://people.example/moa"), Linked.iri("people:moa"));
        assertTrue(Person_.create(p -> p.withId("people:moa")).toJson().contains("\"people:moa\""));
    }
}
