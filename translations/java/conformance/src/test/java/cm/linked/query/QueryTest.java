package cm.linked.query;

import static cm.linked.query.Linked.fields;
import static cm.linked.query.Linked.ref;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Prefix;
import cm.linked.Ref;
import cm.linked.UnknownPrefixException;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Notice_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import cm.linked.graph.DraftGraph_;
import cm.linked.graph.GraphContent;
import cm.linked.graph.GraphPatch;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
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
        Select<Person, Person_.Node> names = Person_.select(p -> p.name);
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
        FakeDataset dataset = FakeDataset.answering("[]");
        Select<Person, Person_.Node> query = Person_.select(p -> p.name).limit(1);
        assertEquals(List.of(), query.exec(dataset));
        assertEquals(List.of(query.toJson()), dataset.sent);
    }

    @Test
    void showsItsJsonWhenPrinted() {
        assertEquals(Person_.count().toJson(), Person_.count().toString());
    }

    @Test
    void tellsConditionsOfBothOrdersApartFromTheOperator() {
        String and = Person_.select()
                .where(p -> p.name.eq("a").and(p.friends().some(f -> f.name.eq("b"))))
                .toJson();
        String or = Person_.select()
                .where(p -> p.name.eq("a").or(p.friends().some(f -> f.name.eq("b"))))
                .toJson();
        assertNotEquals(and, or);
        assertEquals(
                Person_.select()
                        .where(p -> p.friends()
                                .some(f -> f.name.eq("b"))
                                .and(p.hobby.eq("c"))
                                .and(p.name.eq("a")))
                        .toJson(),
                Person_.select()
                        .where(p -> p.name.eq("a")
                                .and(p.friends().some(f -> f.name.eq("b")).and(p.hobby.eq("c"))))
                        .toJson());
    }

    @Test
    void saysWhatIsWrong() {
        assertTrue(message(IllegalArgumentException.class, () -> Person_.select(FieldSet.of(Person_.SHAPE, "nme")))
                .contains("nme"));
        assertTrue(
                message(IllegalArgumentException.class, () -> Person_.select().limit(-1))
                        .contains("-1"));
        assertTrue(
                message(IllegalArgumentException.class, () -> Person_.select().from("graph"))
                        .contains("graph"));
        assertTrue(message(UnknownPrefixException.class, () -> Person_.exists("nope:p1"))
                .contains("Prefix.load"));
        assertTrue(message(IllegalArgumentException.class, () -> Person_.select(p -> fields(p.name, p.hobby))
                        .groupBy("hobby"))
                .contains(".as("));
    }

    @Test
    void addsASecondWhere() {
        Function<Person_.Node, BooleanExpression> name = p -> p.name.eq("a");
        Function<Person_.Node, BooleanExpression> either = p -> p.hobby.eq("b").or(p.hobby.isNotDefined());
        Function<Person_.Node, SetCondition> set = p -> p.friends().some(f -> f.name.eq("c"));
        Function<Person_.Node, SetCondition> none = p -> p.pets().none(x -> x.isBlank());
        assertAdds(name, either, p -> name.apply(p).and(either.apply(p)));
        assertAdds(name, set, p -> name.apply(p).and(set.apply(p)));
        assertAdds(set, name, p -> set.apply(p).and(name.apply(p)));
        assertAdds(set, none, p -> set.apply(p).and(none.apply(p)));
        assertEquals(
                Person_.select()
                        .where(p -> name.apply(p).and(either.apply(p)).and(set.apply(p)))
                        .toJson(),
                Person_.select().where(name).where(either).where(set).toJson());
    }

    private static void assertAdds(
            Function<Person_.Node, ? extends Condition> first,
            Function<Person_.Node, ? extends Condition> second,
            Function<Person_.Node, ? extends Condition> both) {
        assertEquals(
                Person_.select(p -> p.name).where(both).limit(1).toJson(),
                Person_.select(p -> p.name).where(first).limit(1).where(second).toJson());
        assertEquals(
                Person_.update(p -> p.name("x")).where(both).inTransaction("t").toJson(),
                Person_.update(p -> p.name("x"))
                        .where(first)
                        .where(second)
                        .inTransaction("t")
                        .toJson());
        assertEquals(
                Person_.deleteWhere(both).toJson(),
                Person_.deleteWhere(first).where(second).toJson());
    }

    @Test
    void comparesGroupKeysByTheirPath() {
        String friends = Person_.select(
                        p -> fields(p.friends().as("f"), Expr.count().as("n")))
                .groupBy("f")
                .having("f", f -> f.eq(Ref.of("urn:p1")))
                .toJson();
        assertTrue(friends.endsWith("\"having\":{\"friends\":{\"@id\":\"urn:p1\"}}}"), friends);
        String types = Person_.select(
                        p -> fields(p.rdfType().as("t"), Expr.count().as("n")))
                .groupBy("t")
                .having("t", t -> t.eq(Ref.of("urn:T")))
                .toJson();
        assertTrue(types.endsWith("\"having\":{\"$type\":{\"@id\":\"urn:T\"}}}"), types);
    }

    @Test
    void ordersNamesThatAreArrayIndexesAsJavaScriptDoes() {
        String json = Person_.select(p -> fields(
                        p.name.as("4294967295"),
                        p.name.as("10"),
                        p.name.as("01"),
                        p.name.as("2"),
                        p.name.as("4294967294")))
                .toJson();
        assertEquals(
                List.of("2", "10", "4294967294", "4294967295", "01"),
                java.util.regex.Pattern.compile("customKey\":\"(\\d+)")
                        .matcher(json)
                        .results()
                        .map(name -> name.group(1))
                        .toList());
    }

    @Test
    void comparesAPropertyOfAnyKindWithALiteral() {
        String json = Article_.select()
                .where(a -> a.sources().some(s -> s.asValue().eq("Interview")))
                .toJson();
        assertTrue(json.endsWith("\"where\":{\"sources.as(Shape).some\":{\"\":\"Interview\"}}}"), json);
    }

    @Test
    void keepsTheContextItWasGiven() {
        Context nobody = Context.named("user");
        Mutation<Person> update = Person_.update(p -> p.hobby("Go")).forId(nobody.withValue(Ref.of("urn:p1")));
        assertTrue(update.toJson().contains("\"targetId\":\"urn:p1\""), update::toJson);
        assertTrue(Person_.select().forId(nobody).toJson().contains("{\"@ctx\":\"user\"}"));
    }

    @Test
    void copiesTheArraysItGets() {
        Selection[] items = {Linked.fields(), Linked.fields()};
        Fields given = fields(items);
        items[0] = null;
        assertEquals(2, given.items().size());
        assertTrue(given.items().stream().noneMatch(item -> item == null));
    }

    @Test
    void refusesWhatWouldBeLost() {
        assertTrue(message(IllegalArgumentException.class, () -> Person_.select()
                        .minus(p -> p.friends().where(f -> f.name.eq("Moa")).name))
                .contains("has no place"));
        assertTrue(message(
                        IllegalArgumentException.class,
                        () -> Person_.select(
                                p -> p.friends().select(f -> f.name).orderBy(f -> f.bestFriend().name)))
                .contains("its own properties only"));
    }

    /** What is equal in all that is written comes once; what one relation is read for comes together. */
    @Test
    void putsFieldSetsTogether() {
        FieldSet length = FieldSet.of(Person_.SHAPE, p -> p.name.strlen().as("length"));
        assertEquals(length.toJson(), FieldSet.merge(length, length).toJson());
        FieldSet friends = FieldSet.of(Person_.SHAPE, "friends");
        FieldSet names = FieldSet.of(Person_.SHAPE, p -> p.friends().select(f -> f.name));
        FieldSet hobbies = FieldSet.of(Person_.SHAPE, p -> p.friends().select(f -> f.hobby));
        FieldSet two =
                FieldSet.of(Person_.SHAPE, p -> p.friends().select(f -> f.name).limit(2));
        FieldSet card = FieldSet.of(Person_.SHAPE, p -> p.friends().preloadFor(FieldSet.of(Person_.SHAPE, "name")));
        assertEquals("[{\"friends\":[\"name\"]}]", fieldsOf(FieldSet.merge(friends, names)));
        assertEquals("[{\"friends\":[\"name\"]}]", fieldsOf(names.add("friends")));
        assertEquals("[{\"friends\":[\"name\",\"hobby\"]}]", fieldsOf(names.add(hobbies)));
        assertEquals(
                "[{\"friends\":{\"limit\":2,\"fields\":[\"name\"]}},{\"friends\":[\"hobby\"]}]",
                fieldsOf(FieldSet.merge(two, hobbies)));
        assertTrue(
                message(IllegalArgumentException.class, () -> names.add(card)).contains("preloaded for a component"));
        assertTrue(message(
                        IllegalArgumentException.class,
                        () -> length.add(
                                FieldSet.of(Person_.SHAPE, p -> p.name.ucase().as("length"))))
                .contains("Two fields have the name"));
    }

    private static String fieldsOf(FieldSet set) {
        String json = set.toJson();
        return json.substring(json.indexOf("\"fields\":") + 9, json.length() - 1);
    }

    @Test
    void expandsPrefixesInSubjectsOnly() {
        Prefix.add("people", "https://people.example/");
        assertTrue(Person_.exists("people:moa").toJson().contains("https://people.example/moa"));
        assertEquals(Ref.of("https://people.example/moa"), Linked.iri("people:moa"));
        assertTrue(Person_.create(p -> p.withId("people:moa")).toJson().contains("\"people:moa\""));
    }

    @Test
    void readsLiteralsOfAnyType() {
        String start = "{\"v\":\"1.11\",\"shape\":\"https://linked.cm/shape/field-notes/Notice\",";
        assertEquals(
                start + "\"fields\":[{\"remarks\":{\"aggregation\":\"count\"}},"
                        + "{\"subtitle\":{\"where\":{\"\":\"x\"},\"whereIndex\":0}}]}",
                Notice_.select(n -> fields(n.remarks.size(), n.subtitle.where(s -> s.eq("x"))))
                        .toJson());
        assertEquals(
                start + "\"op\":\"select\",\"requires\":[\"max\"],\"fields\":[\"digits\"],"
                        + "\"where\":[\">\",[\"max\",{\"@path\":\"remarks\"}],3]}",
                Notice_.select(n -> n.digits).where(n -> n.remarks.max().gt(3)).toJson());
        assertEquals(
                Notice_.select(n -> n.digits)
                        .where(n -> n.remarks.min().eq("a"))
                        .toJson(),
                DynamicShape.of(Notice_.SHAPE.definition())
                        .select(n -> n.string("digits"))
                        .where(n -> n.values("remarks").min().eq("a"))
                        .toJson());
        assertEquals(
                Notice_.select(n -> n.subtitle).toJson(),
                DynamicShape.of(Notice_.SHAPE.definition())
                        .select(n -> n.value("subtitle"))
                        .toJson());
    }

    @Test
    void looksUpAContextOnce() {
        AtomicInteger looks = new AtomicInteger();
        Context user = Context.named("user").withValue(() -> {
            looks.incrementAndGet();
            return ref("urn:a");
        });
        Person_.select(p -> p.name).forId(user).toJson();
        assertEquals(1, looks.get());
        Person_.select(p -> p.name).where(p -> p.eq(user)).toJson();
        assertEquals(1, looks.get());
    }

    @Test
    void readsTermsOfAnEmptyList() {
        assertEquals(
                "{\"kind\":\"triples_terms\",\"objects\":[]}",
                TripleTerms.objects(List.of()).toJson());
        assertEquals(
                "{\"kind\":\"triples_terms\",\"predicate\":\"urn:p\",\"objects\":[]}",
                TripleTerms.objects(List.of()).withPredicate(Ref.of("urn:p")).toJson());
        assertThrows(IllegalStateException.class, () -> TripleTerms.predicates(List.of())
                .toJson());
        assertThrows(IllegalStateException.class, () -> TripleTerms.objects(List.of())
                .withPredicate(Ref.of("urn:p"))
                .forNode(Ref.of("urn:s"))
                .toJson());
    }

    @Test
    void keepsTheOrderOfContentAndLeavesOutAnEmptyHash() {
        GraphContent content = GraphContent.turtle("");
        GraphPatch patch = GraphPatch.delete(content.withTextFirst()).andInsert(content);
        String json =
                DraftGraph_.patchContent("urn:g", patch).withContentHash("").toJson();
        assertTrue(
                json.endsWith("\"patch\":{\"delete\":{\"text\":\"\",\"mediaType\":\"text/turtle\"},"
                        + "\"insert\":{\"mediaType\":\"text/turtle\",\"text\":\"\"}}}"),
                json);
    }

    @Test
    void keepsWhatEarlierTargetsLeave() {
        Context nobody = Context.named("user");
        SelectOne<Person, Person_.Node> none = Person_.select().forId((String) null);
        assertFalse(none.forId(nobody).toJson().contains("nullSubject"));
        assertFalse(none.forId(nobody.withValue(Ref.of("urn:a"))).toJson().contains("nullSubject"));
        assertFalse(none.forId("urn:a").toJson().contains("nullSubject"));
        assertFalse(none.forIds("urn:a").toJson().contains("nullSubject"));
        assertFalse(none.forAll().toJson().contains("nullSubject"));
        assertFalse(none.forId(nobody).forId("urn:a").toJson().contains("nullSubject"));
        assertTrue(Person_.select().one().limit(5).toJson().endsWith("\"limit\":5,\"one\":true}"));
        String several = Person_.select().one().forIds("urn:a").toJson();
        assertTrue(several.contains("\"limit\":1") && !several.contains("\"one\""), several);
    }
}
