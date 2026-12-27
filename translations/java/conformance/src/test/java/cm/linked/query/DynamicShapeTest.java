package cm.linked.query;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;

/** Queries on a shape that is only known at run time are the queries of its generated model. */
class DynamicShapeTest {

    private static final ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> PERSON =
            DynamicShape.of(Person_.SHAPE.definition());

    private static final Instant IN_2000 = Instant.parse("2000-01-01T00:00:00Z");

    private static void same(Query<?> typed, Query<?> dynamic) {
        assertEquals(typed.toJson(), dynamic.toJson());
    }

    @Test
    void selectsTheSame() {
        same(
                Person_.select(p -> Linked.fields(
                                p.name,
                                p.bestFriend().birthDate.year().as("born"),
                                p.friends().where(f -> f.name.eq("Moa")).nickNames,
                                p.pets().as(Dog_.SHAPE).guardDogLevel))
                        .where(p ->
                                p.friends().some(f -> f.isRealPerson.eq(true)).and(p.birthDate.gt(IN_2000)))
                        .orderBy(p -> p.name),
                PERSON.select(p -> Linked.fields(
                                p.string("name"),
                                p.node("bestFriend")
                                        .dateTime("birthDate")
                                        .year()
                                        .as("born"),
                                p.nodes("friends")
                                        .where(f -> f.string("name").eq("Moa"))
                                        .strings("nickNames"),
                                p.nodes("pets").as(Dog_.SHAPE).guardDogLevel))
                        .where(p -> p.nodes("friends")
                                .some(f -> f.bool("isRealPerson").eq(true))
                                .and(p.dateTime("birthDate").gt(IN_2000)))
                        .orderBy(p -> p.string("name")));
        same(
                Metric_.select(m -> m.scores.max().as("best")),
                DynamicShape.of(Metric_.SHAPE.definition())
                        .select(m -> m.numbers("scores").max().as("best")));
        same(
                Article_.select(a -> a.keywords),
                DynamicShape.of(Article_.SHAPE.definition()).select(a -> a.list("keywords")));
    }

    @Test
    void writesTheSame() {
        same(Person_.create(p -> p.name("Moa").bestFriend(f -> f.name("Jinx"))), PERSON.create(p -> p.set("name", "Moa")
                .set("bestFriend", PERSON.data().set("name", "Jinx"))));
        same(
                Person_.update(p -> p.addFriends(Ref.of("urn:p2"))).forId("urn:p1"),
                PERSON.update(p -> p.add("friends", Ref.of("urn:p2"))).forId("urn:p1"));
    }

    @Test
    void saysWhichMethodToUse() {
        assertMessage("use nodes(…)", () -> PERSON.select(p -> p.node("friends")));
        assertMessage("use node(…)", () -> PERSON.select(p -> p.nodes("bestFriend")));
        assertMessage("is a relation; use node(…) or nodes(…)", () -> PERSON.select(p -> p.string("bestFriend")));
        assertMessage("has any number of values", () -> PERSON.select(p -> p.string("nickNames")));
        assertMessage("nope", () -> PERSON.select(p -> p.string("nope")));
        assertMessage("No shape is registered as urn:none", () -> DynamicShape.of("urn:none"));
    }

    private static void assertMessage(String part, Executable query) {
        String message = assertThrows(IllegalArgumentException.class, query).getMessage();
        assertTrue(message.contains(part), message);
    }
}
