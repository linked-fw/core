package cm.linked.query;

import static cm.linked.query.Linked.fields;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Booking_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.storage.QueryFeature;
import java.util.List;
import java.util.Set;
import java.util.function.Function;
import org.junit.jupiter.api.Test;

/** Paths of a select that end at the same node, by a name. */
class SharedNodesTest {

    private static String fieldsOf(Select<?, ?> query) {
        assertEquals(Set.of(QueryFeature.SHARED_NODES), query.requires());
        String json = query.toJson();
        assertTrue(json.contains("\"op\":\"select\",\"requires\":[\"sharedNodes\"]"), json);
        return json.substring(json.indexOf("\"fields\":") + 9, json.length() - 1);
    }

    @Test
    void namesEveryKindOfPath() {
        assertEquals(
                "[{\"hobby\":{\"sharedAs\":\"x\"}},{\"isRealPerson\":{\"sharedAs\":\"x\"}},{\"birthDate\":{\"sharedAs\":\"x\"}},"
                        + "{\"friends.isRealPerson\":{\"sharedAs\":\"x\"}},{\"friends.birthDate\":{\"sharedAs\":\"x\"}},"
                        + "{\"match(Article)\":{\"sharedAs\":\"x\"}},{\"match(Article).title\":{\"sharedAs\":\"x\"}},"
                        + "{\"pets\":{\"sharedAs\":\"x\"}},{\"friends\":{\"sharedAs\":\"x\"}}]",
                fieldsOf(Person_.select(p -> {
                    var x = p.hobby.sharedAs("x");
                    return fields(
                            x,
                            p.isRealPerson.sharedWith(x),
                            p.birthDate.sharedWith(x),
                            p.friends().isRealPerson.sharedWith(x),
                            p.friends().birthDate.sharedWith(x),
                            Article_.match().sharedWith(x),
                            Article_.match().title.sharedWith(x),
                            p.pets().as(Dog_.SHAPE).sharedWith(x),
                            p.friends().sharedAs("x").as(Employee_.SHAPE));
                })));
        assertEquals(
                "[{\"code\":{\"sharedAs\":\"x\"}},{\"breaks\":{\"sharedAs\":\"x\"}}]",
                fieldsOf(Booking_.select(b -> fields(b.code.sharedAs("x"), b.breaks.sharedAs("x")))));
        assertEquals(
                "[{\"count\":{\"sharedAs\":\"x\"}},{\"scores\":{\"sharedAs\":\"x\"}}]",
                fieldsOf(Metric_.select(m -> fields(m.count.sharedAs("x"), m.scores.sharedAs("x")))));
        var untyped = DynamicShape.of(Person_.SHAPE.definition());
        assertEquals(
                "[{\"name\":{\"sharedAs\":\"x\"}},{\"nickNames\":{\"sharedAs\":\"x\"}}]",
                fieldsOf(untyped.select(p -> fields(
                        p.value("name").sharedAs("x"), p.values("nickNames").sharedAs("x")))));
    }

    @Test
    void keepsTheRestOfTheField() {
        assertEquals(
                "[{\"hobby\":{\"customKey\":\"own\",\"sharedAs\":\"n\",\"where\":{\"\":\"x\"},\"whereIndex\":0}},"
                        + "{\"friends\":{\"sharedAs\":\"n\",\"limit\":2,\"fields\":[\"name\"]}}]",
                fieldsOf(Person_.select(p -> fields(
                        p.hobby
                                .sharedAs("m")
                                .sharedAs("n")
                                .where(h -> h.eq("x"))
                                .as("own"),
                        p.friends().sharedAs("n").select(f -> f.name).limit(2)))));
        FieldSet set = FieldSet.of(Person_.SHAPE, p -> p.hobby.sharedAs("m"));
        assertEquals("[{\"friends\":[{\"hobby\":{\"sharedAs\":\"m\"}}]}]", fieldsOf(Person_.select(p -> p.friends()
                .preloadFor(set))));
        assertEquals("[{\"friends\":[{\"hobby\":{\"sharedAs\":\"m\"}}]}]", fieldsOf(Person_.select(p -> p.friends()
                .select(f -> set))));
        assertTrue(FieldSet.merge(set, FieldSet.of(Person_.SHAPE, p -> fields(p.hobby, p.hobby.sharedAs("n"))), set)
                .toJson()
                .endsWith("[{\"hobby\":{\"sharedAs\":\"m\"}},\"hobby\",{\"hobby\":{\"sharedAs\":\"n\"}}]}"));
        assertThrows(IllegalArgumentException.class, () -> FieldSet.of(Person_.SHAPE, "name")
                .addUnder("friends", set));
    }

    @Test
    void saysNothingWhereNothingIsSelected() {
        for (Query<?> query : List.<Query<?>>of(
                Person_.select()
                        .where(p -> p.friends().sharedAs("m").some(f -> f.name.eq("x")))
                        .minus(p -> p.hobby.sharedAs("m"))
                        .orderBy(p -> p.name.sharedAs("m")),
                Person_.select(p -> p.name.sharedAs("m").ucase()),
                Person_.select().where(p -> p.friends().sharedAs("m").name.eq("x")))) {
            assertFalse(query.toJson().contains("shared"), query.toJson());
            assertFalse(query.requires().contains(QueryFeature.SHARED_NODES));
        }
    }

    @Test
    void refusesWhatHasNoPlaceForAName() {
        for (Function<Person_.Node, Selection> lost : List.<Function<Person_.Node, Selection>>of(
                p -> p.friends().sharedAs("m").size(),
                p -> p.friends().sharedAs("m").where(f -> f.name.eq("x")).name,
                p -> p.friends().sharedAs("m").friends().select(f -> f.name),
                p -> p.friends().select(f -> p.hobby.sharedAs("m")),
                p -> p.hobby.sharedWith(p.friends().sharedAs("m").name),
                p -> p.hobby.sharedWith(p.name.ucase()),
                p -> p.hobby.sharedAs(null))) {
            assertThrows(
                    IllegalArgumentException.class, () -> Person_.select(lost).toJson());
        }
        for (var query : List.of(
                Person_.select(p -> p.friends().select(f -> f.hobby.sharedAs("m"))),
                Person_.select().preload("friends", FieldSet.of(Person_.SHAPE, p -> p.hobby.sharedAs("m"))))) {
            assertThrows(IllegalArgumentException.class, query::count);
            assertThrows(IllegalArgumentException.class, query::exists);
        }
    }

    @Test
    void isNotSentToAStoreThatDoesNotKnowIt() {
        var query = Person_.select(p -> p.hobby.sharedAs("m"));
        FakeDataset store = FakeDataset.answering("[]").supporting(QueryFeature.MIN);
        String problem = assertThrows(UnsupportedOperationException.class, () -> query.exec(store))
                .getMessage();
        assertTrue(problem.contains("sharedNodes"), problem);
        assertEquals(List.of(), query.exec(FakeDataset.answering("[]").supporting(new QueryFeature("sharedNodes"))));
    }
}
