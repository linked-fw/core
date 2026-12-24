package cm.linked.query;

import static cm.linked.query.Expr.concat;
import static cm.linked.query.Linked.iri;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeout;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import cm.linked.fixtures.people.Pet_;
import cm.linked.processor.Compiler;
import cm.linked.shape.ShapeSource;
import cm.linked.shape.ShapeSync;
import cm.linked.shape.ShapeTurtle;
import cm.linked.storage.Dataset;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.DoubleAdder;
import java.util.function.Function;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** What the JSON has no form for is refused, not written as something else. */
class RefusalsTest {

    private static void refused(String part, Executable query) {
        String message = assertThrows(RuntimeException.class, query).getMessage();
        assertTrue(message.contains(part), message);
    }

    @Test
    void keepsAFilterOrRefusesIt() {
        refused("would be lost", () -> Person_.select(p -> p.name)
                .where(p -> p.friends().where(f -> f.name.eq("Moa")).size().gt(1)));
        refused("would be lost", () -> Person_.select(
                        p -> p.friends().where(f -> f.name.eq("Moa")).friends().size())
                .toJson());
    }

    @Test
    void preloadsNoFilteredRelation() {
        refused(
                "would be lost",
                () -> Person_.select(
                        p -> p.friends().where(f -> f.name.eq("Moa")).preloadFor(FieldSet.of(Person_.SHAPE, "name"))));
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
        for (Executable query : List.<Executable>of(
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

    /** The core refuses these, or writes what it cannot read. */
    @Test
    void comparesABooleanThatWouldStandAlone() {
        for (Function<Person_.Node, Condition> condition : List.<Function<Person_.Node, Condition>>of(
                p -> p.isRealPerson.and(p.friends().some(f -> f.name.eq("Moa"))),
                p -> p.isRealPerson.or(p.friends().some(f -> f.name.eq("Moa"))),
                p -> p.isRealPerson.not().and(p.friends().some(f -> f.name.eq("Moa"))),
                p -> p.name.eq("x").or(p.isRealPerson.not()).and(p.friends().some(f -> f.name.eq("Moa"))),
                p -> Expr.val(true),
                p -> p.friends().some(f -> Expr.val(true)),
                p -> p.friends().none(f -> Expr.val(false)))) {
            refused(".eq(true)", () -> Person_.select().where(condition));
            refused(".eq(true)", () -> Person_.deleteWhere(condition));
            refused(".eq(true)", () -> Person_.select().minus(condition));
        }
        refused(".eq(true)", () -> Person_.select()
                .where(p -> p.isRealPerson.not())
                .where(p -> p.friends().some(f -> f.name.eq("Moa"))));
        refused(".eq(true)", () -> Person_.select(p -> p.isRealPerson.where(x -> x)));
        refused(".eq(true)", () -> Person_.select(p -> p.isRealPerson.where(x -> x.not())));
        refused(".eq(true)", () -> Person_.select(
                        p -> Linked.fields(p.hobby.as("hobby"), Expr.count().as("n")))
                .groupBy("hobby")
                .having("n", n -> Expr.val(true)));
    }

    /** The core knows the shape of the context by its value, and cannot read a property without one. */
    @Test
    void readsNoPropertyOfAContextWithoutAValue() {
        AtomicReference<Ref> current = new AtomicReference<>();
        for (Context user : List.of(
                Context.named("user"),
                Context.named("user").withValue((Ref) null),
                Context.named("user").withValue(current::get))) {
            Person_.Node node = user.as(Person_.SHAPE);
            for (Executable query : List.<Executable>of(
                    () -> Person_.select().where(p -> p.name.eq(node.name)),
                    () -> Person_.select().where(p -> node.name.eq("Moa")),
                    () -> Person_.select().where(p -> node.nickNames.eq("Mo")),
                    () -> Person_.select(p -> concat(node.name, "x").as("x")),
                    () -> Person_.select().minus(p -> p.name.eq(node.bestFriend().name)),
                    () -> Person_.deleteWhere(p -> p.name.eq(node.name)),
                    () -> Person_.update(d -> d.name(node.name.ucase())))) {
                refused("withValue", query);
            }
            Person_.select().where(p -> p.eq(user)).toJson();
        }
        Person_.Node later = Context.named("user").withValue(current::get).as(Person_.SHAPE);
        current.set(Ref.of("urn:a"));
        String json = Person_.select().where(p -> p.name.eq(later.name)).toJson();
        assertTrue(json.contains("{\"@ctx\":\"user\",\"@path\":\"name\"}"), json);
    }

    /** For these the core writes the path of the set without the context. */
    @Test
    void keepsAContextOrRefusesIt() {
        Person_.Node user = Context.named("user").as(Person_.SHAPE);
        for (Executable query : List.<Executable>of(
                () -> user.friends().size(),
                () -> user.nickNames.size(),
                () -> user.nickNames.max(),
                () -> user.friends().name.min(),
                () -> user.friends().some(f -> f.name.eq("Moa")),
                () -> user.friends().every(f -> f.name.eq("Moa")),
                () -> user.friends().eq(Ref.of("urn:a")))) {
            refused("the context would be lost", query);
        }
    }

    /** The JSON reads the path of an outer node from the member. */
    @Test
    void changesNothingByAnOuterPath() {
        List<Function<Person_.Node, Condition>> outer = List.of(
                p -> p.friends().some(f -> f.name.eq(p.name)),
                p -> p.friends().every(f -> p.hobby.eq("Chess")),
                p -> p.friends().none(f -> f.friends().some(g -> g.name.eq(f.name))),
                p -> p.friends().some(f -> p.friends().some(g -> g.name.eq("Moa"))),
                p -> p.name.eq("x").and(p.friends().some(f -> p.friends().size().gt(1))),
                p -> p.friends().some(f -> f.oneOf(p.bestFriend())),
                p -> p.friends().some(f -> p.isDefined()));
        for (Function<Person_.Node, Condition> condition : outer) {
            refused("of an outer node", () -> Person_.deleteWhere(condition));
            refused("of an outer node", () -> Person_.update(d -> d.unsetHobby())
                    .where(condition));
            refused("of an outer node", () -> Person_.deleteWhere(p -> p.name.eq("x"))
                    .where(condition));
            Person_.select().where(condition).toJson();
        }
        refused("of the outer node", () -> Person_.select()
                .where(p -> p.friends().some(f -> f.asValue().eq(p.asValue()))));
        refused("of the outer node", () -> Person_.select()
                .where(p -> p.friends().some(f -> f.asValue().neq(p.bestFriend().asValue()))));
        refused("of the outer node", () -> Person_.select(p -> p.name.where(n -> n.eq(p.hobby))));
        Person_.deleteWhere(p ->
                        p.friends().some(f -> f.name.eq(f.hobby).and(f.friends().some(g -> g.name.eq(g.hobby)))))
                .toJson();
    }

    @Test
    void namesEachFieldOnce() {
        refused("'name' and 'hobby'", () -> Person_.select(p -> Linked.fields(p.name.as("x"), p.hobby.as("x"))));
        refused("'hobby' and 'name'", () -> Person_.select(p -> Linked.fields(p.name, p.hobby.as("name"))));
        refused("\"friends\"", () -> Person_.select(p -> Linked.fields(p.friends().name, p.hobby.as("friends"))));
        FieldSet name = FieldSet.of(Person_.SHAPE, p -> p.name.as("x"));
        FieldSet hobby = FieldSet.of(Person_.SHAPE, p -> p.hobby.as("x"));
        refused("\"x\"", () -> FieldSet.merge(name, hobby));
        refused("\"x\"", () -> name.add(hobby));
        Person_.select(p -> Linked.fields(p.friends().name, p.friends().hobby)).toJson();
    }

    @Test
    void takesOnlyDatesThatJavaScriptHas() {
        Instant last = Instant.parse("+275760-09-13T00:00:00Z");
        refused("+275760-09-13", () -> Person_.select().where(p -> p.birthDate.gt(last.plusMillis(1))));
        refused("+275760-09-13", () -> Person_.select().where(p -> p.birthDate.gt(Instant.MIN)));
        refused("+275760-09-13", () -> Person_.create(d -> d.birthDate(Instant.MAX)));
        refused("+275760-09-13", () -> Metric_.create(d -> d.joinedOn(LocalDate.MAX)));
        String json = Person_.select().where(p -> p.birthDate.gt(last)).toJson();
        assertTrue(json.contains("+275760-09-13T00:00:00.000Z"), json);
    }

    @Test
    void readsAChangingNumberOnce() {
        AtomicInteger age = new AtomicInteger(3);
        Metric_.Data data = Metric_.data().score(age);
        age.set(4);
        assertTrue(Metric_.create(data).toJson().contains(":3}"), Metric_.create(data)::toJson);
        AtomicLong large = new AtomicLong(9007199254740993L);
        refused("more digits", () -> Metric_.select().where(p -> p.score.eq(large)));
        refused("more digits", () -> Metric_.create(d -> d.score(large)));
        DoubleAdder nothing = new DoubleAdder();
        nothing.add(Double.NaN);
        refused("DoubleAdder", () -> Metric_.create(d -> d.score(nothing)));
    }

    @Test
    void saysWhatIsNull() {
        String text = null;
        String[] texts = null;
        NodeReference node = null;
        BooleanExpression condition = null;
        for (Executable query : List.<Executable>of(
                () -> Person_.select((Function<Person_.Node, Selection>) null),
                () -> Person_.select().where(null),
                () -> Person_.select().where(p -> p.name.eq("x").and(condition)),
                () -> Person_.select().where(p -> p.name.eq("x").and((SetCondition) null)),
                () -> Person_.select().where(p -> p.name.oneOf(texts)),
                () -> Person_.select().where(p -> p.friends().some(null)),
                () -> FieldSet.of(Person_.SHAPE, text),
                () -> Person_.select().forIds(text),
                () -> Person_.select().minus((ShapeType<?, ?, ?, ?>) null),
                () -> Person_.select().groupBy(text),
                () -> Person_.delete(Ref.of("urn:a"), node),
                () -> Person_.update(d -> d.addFriends(Ref.of("urn:a"), null)),
                () -> Person_.create(d -> d.friends(Ref.of("urn:a"), null)),
                () -> Person_.create(d -> d.set(null, 1)),
                () -> Person_.count().exec((Dataset) null),
                () -> Person_.select(p -> Expr.firstDefined(p.name, null)),
                () -> Person_.select(p -> Expr.ifThen(null, "a", "b")),
                () -> Linked.ref(null),
                () -> Ref.of(null),
                () -> new ShapeTurtle().write((ShapeSource) null),
                () -> ShapeSync.to(null))) {
            String message = assertThrows(RuntimeException.class, query).getMessage();
            assertTrue(
                    message != null
                            && message.matches("(?s).*(must not be null|hold null|null is no|got null|'null').*"),
                    message);
        }
    }

    @Test
    void pagesAsFarAsJsonCan() {
        assertTrue(Person_.select().offset(5_000_000_000L).toJson().contains("\"offset\":5000000000"));
        refused("must not be above", () -> Person_.select().limit(Long.MAX_VALUE));
        refused("must not be negative", () -> Person_.select().limit(-1));
    }

    @Test
    void namesFieldsWithSomething() {
        refused("must not be empty", () -> Person_.select(p -> p.name.as("")));
    }

    @Test
    void endsWithTheTransaction() {
        Query<List<Person>> query = Person_.select(p -> p.name).inTransaction("t-1");
        assertEquals(query.toJson(), query.inTransaction("t-1").toJson());
        refused("already runs", () -> query.inTransaction("t-2"));
        refused("empty", () -> Person_.count().inTransaction(null));
    }

    /** The order of a hash set can differ between two runs of a program. */
    @Test
    void ordersSetsThatHaveNoOrder() {
        List<Integer> ages = List.of(100, 33, 1, 64, 17);
        assertEquals(
                Person_.select(p -> p.name)
                        .where(p -> p.name.oneOf("a", "b", "c"))
                        .toJson(),
                Person_.select(p -> p.name)
                        .where(p -> p.name.oneOf(java.util.Set.of("c", "a", "b")))
                        .toJson());
        assertTrue(Person_.select(p -> p.name)
                .forIds(new HashSet<>(
                        ages.stream().map(age -> Ref.of("urn:" + age)).toList()))
                .toJson()
                .contains("[\"urn:1\",\"urn:100\",\"urn:17\",\"urn:33\",\"urn:64\"]"));
    }

    @Test
    void takesLongListsAndRefusesDeepNesting() {
        List<String> names = IntStream.range(0, 10_000).mapToObj(i -> "n" + i).toList();
        assertTrue(Person_.select(p -> p.name)
                .where(p -> p.name.oneOf(names))
                .toJson()
                .contains("\"n9999\""));
        refused("nested too deeply", () -> Person_.select(p -> p.name)
                .where(p -> names.stream()
                        .map(p.name::eq)
                        .reduce(BooleanExpression::or)
                        .orElseThrow())
                .toJson());
    }

    /** Wherever the depth is met, it is this error and not a StackOverflowError. */
    @Test
    void refusesDeepNestingEverywhere() {
        Function<Person_.Node, BooleanExpression> deep = p -> IntStream.range(0, 20_000)
                .mapToObj(i -> p.name.eq("n" + i))
                .reduce(BooleanExpression::or)
                .orElseThrow();
        for (Executable query : List.<Executable>of(
                () -> Person_.select().where(p -> deep.apply(p).not()).toJson(),
                () -> Person_.select().where(deep::apply).toString(),
                () -> Person_.select(
                                p -> Linked.fields(p.hobby.as("h"), Expr.count().as("n")))
                        .where(deep::apply)
                        .groupBy("h")
                        .toJson(),
                () -> Person_.select().minus(deep::apply).toJson(),
                () -> Person_.select()
                        .where(p -> p.friends().some(deep::apply).and(deep.apply(p)))
                        .toJson(),
                () -> Person_.select().where(p -> some(p, 20_000)).toJson(),
                () -> Person_.deleteWhere(deep::apply).toJson(),
                () -> Person_.update(d -> d.name("x")).where(deep::apply).toJson(),
                () -> Person_.create(described(20_000)).toJson(),
                () -> Metric_.select(m -> IntStream.range(0, 20_000)
                                .mapToObj(i -> 1)
                                .reduce(m.score.plus(1), (sum, one) -> sum.plus(one), (a, b) -> a)
                                .as("x"))
                        .toJson())) {
            refused("nested too deeply", query);
        }
    }

    private static SetCondition some(Person_.Node person, int depth) {
        return person.friends().some(f -> depth == 0 ? f.name.eq("Moa") : some(f, depth - 1));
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
                    Person_.select(p -> p.name).where(p -> p.friends().size().gt(p.pets().size()))     | SizeExpression cannot be converted to Number
                    Person_.select(p -> p.friends().size().plus(1).as("x"))                            | cannot find symbol
                    Person_.select(p -> p.name).where(p -> p.name.strlen().gt(p.friends().size()))     | SizeExpression cannot be converted
                    Person_.select(p -> p.name).where(p -> p.name.eq("x").and(p.isRealPerson))         | BooleanPath cannot be converted
                    Person_.select(p -> p.name).where(p -> p.isRealPerson)                             | BooleanPath cannot be converted to Condition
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
        assertThrows(RuntimeException.class, () -> Metric_.deleteWhere(m -> m.joinedOn.lt(noDay)));
        assertThrows(RuntimeException.class, () -> Person_.deleteWhere(null));
    }
}
