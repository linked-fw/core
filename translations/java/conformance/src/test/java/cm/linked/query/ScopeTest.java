package cm.linked.query;

import static cm.linked.query.Linked.fields;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Person_;
import java.util.List;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;

/** Paths of the nodes around a callback: each is written from where it is used, not from where it was made. */
class ScopeTest {

    private static void where(String expected, Function<Person_.Node, Condition> condition) {
        String where = "\"where\":" + expected;
        for (Query<?> query : List.of(
                Person_.select().where(condition),
                Person_.select().where(condition).count(),
                Person_.select().where(condition).exists(),
                Person_.deleteWhere(condition),
                Person_.update(d -> d.hobby("Go")).where(condition))) {
            assertTrue(query.toJson().contains(where), () -> query.toJson() + " has no " + where);
        }
    }

    private static void fieldsOf(String expected, Function<Person_.Node, Selection> selection) {
        String json = Person_.select(selection).toJson();
        assertEquals(expected, json.substring(json.indexOf("\"fields\":") + 9, json.length() - 1));
        String set = FieldSet.of(Person_.SHAPE, selection).toJson();
        assertEquals(expected, set.substring(set.indexOf("\"fields\":") + 9, set.length() - 1));
    }

    @Test
    void countsTheScopesWhereAConditionIsUsed() {
        where("{\"friends.some\":{\"friends.some\":{\"^.^.name\":\"Moa\"}}}", p -> {
            Condition moa = p.name.eq("Moa");
            return p.friends().some(f -> f.friends().some(g -> moa));
        });
        // The filter is two scopes further in than where it was made.
        where(
                "{\"friends.some\":{\"^.friends.some\":{\"hobby\":{\"@path\":\"^.^.hobby\"},\"name\":{\"@path\":\"^.name\"}}}}",
                p -> {
                    Person_.NodeSet mates = p.friends().where(f -> f.hobby.eq(p.hobby));
                    return p.friends().some(g -> mates.some(h -> h.name.eq(g.name)));
                });
        where(
                "{\"friends.some\":{\"and\":[{\"^.friends.some\":{\"hobby\":\"Go\",\"name\":{\"@path\":\"^.name\"}}},"
                        + "{\"hobby\":\"Go\"}]}}",
                p -> {
                    Person_.NodeSet players = p.friends().where(f -> f.hobby.eq("Go"));
                    return players.some(f -> players.some(g -> g.name.eq(f.name)));
                });
    }

    @Test
    void comparesSetsWithNodesAround() {
        where("{\"friends.some\":{\"\":{\"@path\":\"^\"}}}", p -> p.friends().eq(p));
        where("{\"friends.some\":{\"friends.some\":{\"\":{\"@path\":\"^.^.bestFriend\"}}}}", p -> p.friends()
                .some(f -> f.friends().eq(p.bestFriend())));
        where(
                "{\"friends.some\":[\"CONCAT\",{\"@path\":\"^\"},{\"@path\":\"^.friends\"},[\"count\",{\"@path\":\"^.friends\"}]]}"
                        .replace("[\"CONCAT\"", "[\"=\",[\"CONCAT\"")
                        .replace("]]}", "]],\"x\"]}"),
                p -> p.friends()
                        .some(f ->
                                Expr.concat(p, p.friends(), p.friends().size()).eq("x")));
    }

    @Test
    void filtersWhatOneNodeHasByTheNodesAround() {
        fieldsOf(
                "[{\"name\":{\"where\":{\"\":{\"@path\":\"^.hobby\"}},\"whereIndex\":0}}]",
                p -> p.name.where(n -> n.eq(p.hobby)));
        fieldsOf(
                "[{\"friends\":[{\"name\":{\"where\":{\"\":{\"@path\":\"^.^.hobby\"}},\"whereIndex\":0}}]}]",
                p -> p.friends().select(f -> f.name.where(n -> n.eq(p.hobby))));
        fieldsOf(
                "[{\"friends\":{\"where\":{\"^.friends.some\":{\"and\":[{\"name\":{\"@path\":\"^.name\"}},[\"BOUND\",{\"@path\":\"\"}]]}},"
                        + "\"whereIndex\":0}}]",
                p -> p.friends()
                        .where(f -> p.friends().where(g -> g.name.eq(f.name)).some()));
    }

    @Test
    void selectsOneValueOfANodeAround() {
        fieldsOf(
                "[{\"bestFriend\":[{\"friends\":{\"where\":{\"name\":{\"@path\":\"^.^.name\"}},\"whereIndex\":0,\"fields\":["
                        + "{\"name\":{\"customKey\":\"a\"}},{\"value\":{\"@path\":\"^.^.name\"},\"customKey\":\"b\"},"
                        + "{\"value\":[\"CONCAT\",{\"@path\":\"^.name\"},{\"@path\":\"name\"}],\"customKey\":\"c\"}]}}]}]",
                p -> p.bestFriend().select(f -> f.friends()
                        .where(g -> g.name.eq(p.name))
                        .select(g -> fields(
                                g.name.as("a"),
                                p.name.as("b"),
                                f.name.concat(g.name).as("c")))));
        fieldsOf(
                "[{\"friends\":[{\"value\":{\"@path\":\"^.firstPet.as(Dog).guardDogLevel\"},\"customKey\":\"x\"}]}]",
                p -> p.friends()
                        .select(f -> p.firstPet().as(Dog_.SHAPE).guardDogLevel.as("x")));
        for (Function<Person_.Node, Selection> refused : List.<Function<Person_.Node, Selection>>of(
                p -> p.friends().select(f -> p.pets()),
                p -> p.friends().select(f -> p.name.where(n -> n.eq("x"))),
                p -> p.friends().select(f -> p.bestFriend().select(b -> b.name)))) {
            assertTrue(assertThrows(IllegalArgumentException.class, () -> Person_.select(refused))
                    .getMessage()
                    .contains("Select it there"));
        }
    }

    /** A field set is written about the node it is used for, wherever its own callback was. */
    @Test
    void movesFieldSets() {
        FieldSet card = FieldSet.of(
                Person_.SHAPE,
                p -> fields(
                        p.name,
                        p.friends().where(f -> f.hobby.eq(p.hobby)).name,
                        p.friends().select(f -> fields(f.name, p.hobby.as("of")))));
        String own = "\"name\",{\"friends.name\":{\"where\":{\"hobby\":{\"@path\":\"^.hobby\"}},\"whereIndex\":0}},"
                + "{\"friends\":[\"name\",{\"value\":{\"@path\":\"^.hobby\"},\"customKey\":\"of\"}]}";
        fieldsOf("[" + own + "]", p -> card);
        fieldsOf("[" + own + ",\"hobby\"]", p -> fields(card, p.hobby));
        fieldsOf("[{\"friends\":[" + own + "]}]", p -> p.friends().select(f -> card));
        FieldSet more = FieldSet.of(Person_.SHAPE, p -> p.friends().select(f -> p.birthDate.as("born")));
        assertTrue(card.add(more)
                .toJson()
                .endsWith("{\"value\":{\"@path\":\"^.hobby\"},\"customKey\":\"of\"},"
                        + "{\"value\":{\"@path\":\"^.birthDate\"},\"customKey\":\"born\"}]}]}"));
        assertTrue(Person_.select(card).toFieldSet().add("birthDate").toJson().contains("^.hobby"));
        String having = Person_.select(FieldSet.of(
                        Person_.SHAPE,
                        p -> fields(p.hobby.as("hobby"), p.name.max().as("last"))))
                .groupBy("hobby")
                .having("last", last -> last.gt("M"))
                .toJson();
        assertTrue(having.contains("\"having\":[\">\",[\"max\",{\"@path\":\"name\"}],\"M\"]"), having);
    }

    @Test
    void computesFromTheNodeThatIsChanged() {
        String json = Person_.update((d, old) -> d.hobby(old.name.ucase()))
                .where(p -> p.friends().some(f -> f.name.eq(p.name)))
                .toJson();
        assertTrue(json.contains("[\"UCASE\",{\"@path\":\"name\"}]") && json.contains("{\"@path\":\"^.name\"}"), json);
    }

    @Test
    void writesASetOfMatchFromWhereItIsUsed() {
        where(
                "{\"friends.some\":{\"match(Article).some\":{\"author\":{\"@path\":\"^.^\"},\"title\":{\"@path\":\"^.name\"}}}}",
                p -> {
                    Article_.NodeSet own = Article_.match(a -> a.author().eq(p));
                    return p.friends().some(f -> own.some(a -> a.title.eq(f.name)));
                });
        assertTrue(
                Person_.select()
                        .minus(p -> Article_.match())
                        .toJson()
                        .contains(
                                "[[\"https://linked.cm/shape/core/Shape.$match/https://linked.cm/shape/field-notes/Article\"]]"));
    }

    @Test
    void refusesNodesOfOtherQueries() {
        Person_.Node[] kept = new Person_.Node[2];
        Consumer<Person_.Node> keep = node -> kept[kept[0] == null ? 0 : 1] = node;
        Query<?> first = Person_.select(p -> p.friends().select(f -> {
            keep.accept(p);
            keep.accept(f);
            return f.name;
        }));
        assertTrue(first.toJson().contains("friends"));
        for (Person_.Node other : kept) {
            for (Supplier<Query<?>> query : List.<Supplier<Query<?>>>of(
                    () -> Person_.select(p -> other.name),
                    () -> Person_.select(p -> other.friends()),
                    () -> Person_.select(p -> other.friends().size()),
                    () -> Person_.select(p -> other.name.ucase()),
                    () -> Person_.select(p -> FieldSet.of(Person_.SHAPE, q -> other.name.ucase())),
                    () -> Person_.select().where(p -> other.name.eq("x")),
                    () -> Person_.select().where(p -> other.friends().some(f -> f.name.eq("x"))),
                    () -> Person_.select().where(p -> p.friends().some(f -> f.eq(other))),
                    () -> Person_.select().orderBy(p -> other.name),
                    () -> Person_.select().minus(p -> other.name),
                    () -> Person_.select()
                            .minus(p -> p.friends().where(f -> f.eq(other)).some()),
                    () -> Person_.create(d -> d.name(other.name.ucase())),
                    () -> Person_.update(d -> d.name(other.name.ucase())).forAll(),
                    () -> Person_.deleteWhere(p -> p.name.eq(other.name)))) {
                assertThrows(IllegalArgumentException.class, () -> query.get().toJson(), () -> query.get()
                        .toJson());
            }
        }
    }
}
