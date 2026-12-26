package cm.linked.query;

import static cm.linked.query.Expr.concat;
import static cm.linked.query.Linked.fields;
import static cm.linked.query.Linked.iri;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeout;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.fixtures.people.Pet_;
import cm.linked.processor.Compiler;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** What the JSON has no form for is refused, not written as something else. */
class RefusalsTest {

    private static final FieldSet CARD = FieldSet.of(Person_.SHAPE, "name");

    /** A write says what is wrong when it is used, anything else when it is made. */
    private static void refused(String part, Supplier<?> query) {
        String message = assertThrows(RuntimeException.class, () -> {
                    if (query.get() instanceof Query<?> made && isWrite(made)) {
                        made.toJson();
                    }
                })
                .getMessage();
        assertTrue(message.contains(part), message);
    }

    private static boolean isWrite(Query<?> query) {
        return query instanceof Mutation || query instanceof ConditionalMutation;
    }

    @Test
    void keepsAFilterOrRefusesIt() {
        for (Function<Person_.NodeSet, Condition> lost : List.<Function<Person_.NodeSet, Condition>>of(
                moas -> moas.size().gt(1),
                moas -> moas.size().oneOf(1, 2),
                moas -> moas.hobby.eq("Go"),
                moas -> moas.hobby.max().eq("Go"),
                moas -> moas.friends().some(f -> f.name.eq("Jinx")),
                moas -> moas.friends().eq(iri("urn:p")))) {
            refused("has no place", () -> Person_.select()
                    .where(p -> lost.apply(p.friends().where(f -> f.name.eq("Moa")))));
        }
        refused(
                "has no place",
                () -> Person_.select(
                        p -> p.friends().where(f -> f.name.eq("Moa")).friends().preloadFor(CARD)));
        refused("has no place", () -> Person_.update((d, p) ->
                        d.hobby(p.friends().where(f -> f.name.eq("Moa")).hobby.max()))
                .forId("urn:p")
                .toJson());
    }

    @Test
    void sortsBySomething() {
        refused("something to sort by", () -> Person_.select(p -> p.name).orderBy(p -> Linked.fields()));
    }

    @Test
    void addsNoSecondFilterForAPath() {
        FieldSet chess = FieldSet.of(Person_.SHAPE, p -> p.friends().where(f -> f.hobby.eq("Chess")).name);
        FieldSet go = FieldSet.of(Person_.SHAPE, p -> p.friends().where(f -> f.hobby.eq("Go")).name);
        assertThrows(IllegalArgumentException.class, () -> FieldSet.merge(chess, go));
        assertEquals(chess.toJson(), FieldSet.merge(chess, chess).toJson());
    }

    /** Java joins texts with the {@code toString} of whatever else is there. */
    @Test
    void doesNotCompareWithTheTextOfAPath() {
        for (Function<Person_.Node, String> text : List.<Function<Person_.Node, String>>of(
                p -> "Dr. " + p.hobby,
                p -> p.friends() + "",
                p -> "" + p.name.strlen(),
                p -> String.valueOf(p.name.eq("x")),
                p -> "x" + p.friends().some(f -> f.name.eq("x")),
                p -> "" + p.friends().size(),
                p -> "" + Context.named("user"))) {
            refused("concat(", () -> Person_.select(p -> p.name).where(p -> p.name.eq(text.apply(p))));
            refused("concat(", () -> Person_.update((d, p) -> d.name(text.apply(p)))
                    .forId(iri("urn:p"))
                    .toJson());
            refused("concat(", () -> Person_.select(
                            p -> concat(p.name, text.apply(p)).as("x"))
                    .toJson());
        }
    }

    /** A name or an id is no place for a path, and the text would be written as it is. */
    @Test
    void putsNoPathInANameOrAnId() {
        Context user = Context.named("user");
        String shape = "urn:" + Person_.SHAPE;
        for (Supplier<?> query : List.<Supplier<?>>of(
                () -> Person_.select(p -> p.name.as("n" + p.hobby)),
                () -> Person_.select(p -> p.bestFriend().as("of " + p)),
                () -> Linked.ref("urn:" + user),
                () -> Linked.iri("urn:" + user),
                () -> Ref.of(shape),
                () -> Person_.select().forId(shape),
                () -> Person_.select().forIds("urn:a", shape),
                () -> Person_.exists(shape),
                () -> Person_.delete(shape),
                () -> Person_.update(d -> d.name("x")).forId(shape),
                () -> Person_.upsert(d -> d.name("x")).forId("urn:" + user),
                () -> Person_.create(d -> d.name("x").withId("urn:" + user)),
                () -> RdfList.at("urn:" + user, "a"),
                () -> Context.named("u" + user),
                () -> Person_.select().from("urn:" + user),
                () -> Person_.count().inTransaction("t" + user))) {
            refused("cannot hold a path", query);
        }
        refused("concat(", () -> Person_.select().where(p -> p.name.eq("Dr. " + Person_.data())));
        refused("concat(", () -> Person_.create(d -> d.name("Dr. " + Person_.SHAPE)));
    }

    /** A property that is a boolean is a condition, a plain boolean is none. */
    @Test
    void comparesAPlainBoolean() {
        for (Function<Person_.Node, Condition> condition : List.<Function<Person_.Node, Condition>>of(
                p -> Expr.val(true),
                p -> p.friends().some(f -> Expr.val(true)),
                p -> p.friends().none(f -> Expr.val(false)))) {
            refused(".eq(true)", () -> Person_.select().where(condition));
            refused(".eq(true)", () -> Person_.deleteWhere(condition));
            refused(".eq(true)", () -> Person_.select().minus(condition));
        }
        Person_.Node user = Context.named("user").as(Person_.SHAPE);
        Map.of(
                        Person_.select().where(p -> user.isRealPerson),
                        "\"where\":[\"and\",{\"@ctx\":\"user\",\"@path\":\"isRealPerson\"}]",
                        Person_.select()
                                .where(p -> p.isRealPerson.or(p.friends().some())),
                        "{\"or\":[{\"friends.some\":[\"BOUND\",{\"@path\":\"\"}]},[\"and\",{\"@path\":\"isRealPerson\"}]]}",
                        Person_.deleteWhere(p -> p.isRealPerson),
                        "\"where\":[\"and\",{\"@path\":\"isRealPerson\"}]",
                        Person_.select().where(p -> p.friends().some().and(user.isRealPerson)),
                        "[\"and\",{\"@ctx\":\"user\",\"@path\":\"isRealPerson\"}]",
                        Person_.select().minus(p -> p.isRealPerson),
                        "\"propertyPaths\":[[\"https://linked.cm/shape/core/Person.isRealPerson\"]]")
                .forEach((query, part) -> assertTrue(query.toJson().contains(part), query.toJson()));
        refused(".eq(true)", () -> Person_.select(
                        p -> Linked.fields(p.hobby.as("hobby"), Expr.count().as("n")))
                .groupBy("hobby")
                .having("n", n -> Expr.val(true)));
    }

    /** The shape is known by {@code as}, so no value is needed to write a property of a context. */
    @Test
    void readsAPropertyOfAContextWithoutAValue() {
        Person_.Node user = Context.named("user").as(Person_.SHAPE);
        for (Query<?> query : List.of(
                Person_.select().where(p -> p.name.eq(user.name)),
                Person_.select(p -> concat(user.name, "x").as("x")),
                Person_.select(p -> user.name.as("x")),
                Person_.deleteWhere(p -> p.name.eq(user.name)),
                Person_.update(d -> d.name(user.name.ucase())).forId("urn:p"))) {
            String json = query.toJson();
            assertTrue(json.contains("{\"@ctx\":\"user\",\"@path\":\"name\"}"), json);
        }
        refused("more than one step", () -> Person_.select().where(p -> p.name.eq(user.bestFriend().name)));
        refused("one value at most", () -> Person_.select(p -> user.nickNames.as("x")));
        refused("lead to a select or to minus", () -> Person_.select().orderBy(p -> user.name));
        refused("lead to a select or to minus", () -> Person_.select().minus(p -> user.bestFriend()));
    }

    @Test
    void countsTheValuesOfAContext() {
        Person_.Node user = Context.named("user").as(Person_.SHAPE);
        String friends = "[\"count\",{\"@ctx\":\"user\",\"@path\":\"friends\"}]";
        Map.of(
                        Person_.select()
                                .where(p -> p.friends().size().gt(user.friends().size())),
                        "[\">\",[\"count\",{\"@path\":\"friends\"}]," + friends + "]",
                        Person_.select().where(p -> user.nickNames.size().oneOf(1, 2)),
                        "[\"in\",[\"count\",{\"@ctx\":\"user\",\"@path\":\"nickNames\"}],1,2]",
                        Person_.select(p -> user.nickNames.max().as("n")),
                        "[\"max\",{\"@ctx\":\"user\",\"@path\":\"nickNames\"}]",
                        Person_.select(p -> user.friends().size().eq(1).as("n")),
                        "[\"=\"," + friends + ",1]")
                .forEach((query, part) -> assertTrue(query.toJson().contains(part), query.toJson()));
        refused("counted", () -> Person_.select(p -> user.friends().size().as("n")));
    }

    /** A list of numbers takes what one number takes in its place. */
    @Test
    void mixesCountsAndPathsInAList() {
        Map.of(
                        Metric_.select(m -> m.count).where(m -> m.count.notOneOf(m.scores.size(), Expr.val(7))),
                        "{\"count\":{\"notOneOf\":[[\"count\",{\"@path\":\"scores\"}],7]}}",
                        Metric_.select(m -> m.count).where(m -> m.count.oneOf(m.count, m.count.plus(1), Expr.val(7))),
                        "{\"count\":{\"oneOf\":[{\"@path\":\"count\"},[\"+\",{\"@path\":\"count\"},1],7]}}",
                        Metric_.select(m -> m.count).where(m -> m.scores.size().oneOf(m.scores.size(), m.count)),
                        "[\"in\",[\"count\",{\"@path\":\"scores\"}],[\"count\",{\"@path\":\"scores\"}],{\"@path\":\"count\"}]")
                .forEach((query, part) -> assertTrue(query.toJson().contains(part), query.toJson()));
    }

    @Test
    void keepsAContextOrRefusesIt() {
        Person_.Node user = Context.named("user").as(Person_.SHAPE);
        for (Supplier<?> query : List.<Supplier<?>>of(
                () -> user.friends().some(f -> f.name.eq("Moa")),
                () -> user.friends().every(f -> f.name.eq("Moa")),
                () -> user.friends().eq(Ref.of("urn:a")))) {
            refused("no form for a condition on its members", query);
        }
    }

    /** The JSON reads the path of an outer node from the member. */
    @Test
    void readsNoOuterPath() {
        List<Function<Person_.Node, Condition>> outer = List.of(
                p -> p.friends().some(f -> f.name.eq(p.name)),
                p -> p.friends().every(f -> p.hobby.eq("Chess")),
                p -> p.friends().none(f -> f.friends().some(g -> g.name.eq(f.name))),
                p -> p.friends().some(f -> p.friends().some(g -> g.name.eq("Moa"))),
                p -> p.name.eq("x").and(p.friends().some(f -> p.friends().size().gt(1))),
                p -> p.friends().some(f -> f.friends().size().gt(p.nickNames.size())),
                p -> p.friends().some(f -> f.oneOf(p.bestFriend())),
                p -> p.friends().some(f -> p.isDefined()),
                p -> p.friends().where(f -> f.name.eq(p.name)).some(f -> f.name.eq("Moa")),
                p -> p.friends().some(f -> f.asValue().eq(p.asValue())),
                p -> p.friends().some(f -> f.asValue().neq(p.bestFriend().asValue())));
        for (Function<Person_.Node, Condition> condition : outer) {
            refused("callback about a member", () -> Person_.select().where(condition));
            refused("callback about a member", () -> Person_.deleteWhere(condition));
            refused("callback about a member", () -> Person_.update(d -> d.unsetHobby())
                    .where(condition));
            refused("callback about a member", () -> Person_.deleteAll().where(condition));
        }
        for (Function<Person_.Node, Selection> fields : List.<Function<Person_.Node, Selection>>of(
                p -> p.name.where(n -> n.eq(p.hobby)),
                p -> p.friends().where(f -> f.name.eq(p.name)).name,
                p -> p.bestFriend().select(f -> p.name),
                p -> p.friends().select(f -> f.friends().select(g -> f.name)),
                p -> p.friends().select(f -> p.friends().size()),
                p -> p.friends().select(f -> f.name.concat(p.name).as("x")),
                p -> p.friends().select(f -> f.name).orderBy(f -> p.name))) {
            refused("callback about a member", () -> Person_.select(fields).toJson());
        }
        Person_.deleteWhere(p ->
                        p.friends().some(f -> f.name.eq(f.hobby).and(f.friends().some(g -> g.name.eq(g.hobby)))))
                .toJson();
        Person_.select(p -> p.friends().select(f -> f.friends()
                        .select(g -> fields(g.name, g.friends().size()))
                        .orderBy(g -> g.name)))
                .toJson();
    }

    private static Person_.Data described(int depth) {
        Person_.Data person = Person_.data().name("last");
        for (int i = 0; i < depth; i++) {
            person = Person_.data().bestFriend(person).firstPet(Pet_.data());
        }
        return person;
    }

    @Test
    void takesLongListsAndPathsInNoTime() {
        String list = assertTimeout(Duration.ofSeconds(3), () -> Article_.create(a -> a.title("t")
                        .code("NL-1")
                        .set(
                                "sources",
                                RdfList.of(IntStream.range(0, 10_000).boxed().toArray())))
                .toJson());
        assertTrue(list.contains("9999"));
        String path = assertTimeout(Duration.ofSeconds(3), () -> Person_.select(p -> {
                    Person_.Node at = p;
                    for (int i = 0; i < 10_000; i++) {
                        at = at.bestFriend();
                    }
                    return at.name;
                })
                .toJson());
        assertTrue(path.endsWith("bestFriend.name\"]}"));
    }

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            textBlock =
                    """
                    Person_.select(p -> p.name).where(p -> p.name.eq(p.friends().size()))              | SizeExpression cannot be converted
                    Person_.select(p -> p.friends().size().plus(1).as("x"))                            | cannot find symbol
                    Person_.select(p -> p.name).where(p -> p.name.strlen().gt(p.friends().size()))     | SizeExpression cannot be converted
                    Person_.select(p -> p.name).where(p -> p.name.eq("x").and(p.hobby))                | StringPath cannot be converted
                    Person_.select(p -> p.name).where(p -> p.nickNames)                                | StringSetPath cannot be converted to Condition
                    Person_.select(p -> p.name).inTransaction("t").where(p -> p.name.eq("x"))          | cannot find symbol
                    Person_.update(p -> p.name("x")).inTransaction("t").where(p -> p.name.eq("y"))     | cannot find symbol
                    """)
    void doesNotCompile(String code, String message) {
        String source =
                "package acme; import cm.linked.fixtures.people.*; interface Wrong { static Object query() { return "
                        + code + "; } }";
        List<Compiler.Problem> errors =
                Compiler.compile(Map.of("acme.Wrong", source)).errors();
        assertFalse(errors.isEmpty());
        assertTrue(errors.toString().contains(message), errors::toString);
    }

    /** A search text that is missing by accident must not match everything, least of all in a delete. */
    @Test
    void refusesNullInACondition() {
        String none = null;
        LocalDate noDay = null;
        Collection<String> withNull = java.util.Arrays.asList("a", null);
        List<Function<Person_.Node, Condition>> conditions = List.of(
                p -> p.name.eq(none),
                p -> p.name.neq(none),
                p -> p.name.contains(none),
                p -> p.name.startsWith(none),
                p -> p.name.endsWith(none),
                p -> p.name.matches(none),
                p -> p.name.matches("a", null),
                p -> p.name.gt(none),
                p -> p.name.lte(none),
                p -> p.name.concat("a", null).eq("a"),
                p -> p.name.replace("a", null).eq("a"),
                p -> p.name.before(none).eq("a"),
                p -> p.name.after(none).eq("a"),
                p -> p.name.defaultTo(none).eq("a"),
                p -> p.name.oneOf("a", null),
                p -> p.name.notOneOf("a", null),
                p -> p.name.oneOf(withNull),
                p -> p.name.notOneOf(withNull),
                p -> p.nickNames.eq(none),
                p -> p.bestFriend().eq(null),
                p -> p.bestFriend().oneOf((NodeOperand) null),
                p -> p.friends().eq(null),
                p -> p.friends().some(f -> f.name.contains(none)),
                p -> p.friends().some(f -> null),
                p -> p.name.eq("a").and((BooleanExpression) null),
                p -> null);
        for (int i = 0; i < conditions.size(); i++) {
            Function<Person_.Node, Condition> condition = conditions.get(i);
            String which = "condition " + i;
            assertThrows(
                    RuntimeException.class, () -> Person_.deleteWhere(condition).toJson(), which);
            assertThrows(
                    RuntimeException.class,
                    () -> Person_.select().where(condition).toJson(),
                    which);
            assertThrows(
                    RuntimeException.class,
                    () -> Person_.update(p -> p.hobby("x")).where(condition).toJson(),
                    which);
        }
        assertThrows(RuntimeException.class, () -> Metric_.deleteWhere(m -> m.joinedOn.lt(noDay))
                .toJson());
        assertThrows(RuntimeException.class, () -> Person_.deleteWhere(null).toJson());
    }
}
