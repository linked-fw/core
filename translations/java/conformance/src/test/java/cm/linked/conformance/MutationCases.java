package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.fixtures.notes.Field.field;

import cm.linked.Ref;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.DynamicShape;
import cm.linked.query.Expr;
import cm.linked.query.Mutation;
import cm.linked.query.Query;
import cm.linked.query.RdfList;
import cm.linked.query.UpdateTarget;
import cm.linked.shape.Shape_;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Supplier;

/** The features that change data. */
final class MutationCases {

    private static final String ONE_TARGET = "a write is for given nodes or for those that meet a condition";

    private static final String NO_INTO =
            "the graph a mutation writes to is never on the wire, so there is no method to name it";

    private MutationCases() {}

    private static Supplier<? extends Query<?>> create(Function<Person_.Data, Person_.Data> person) {
        return () -> Person_.create(person);
    }

    /** An update of p1. */
    private static Supplier<? extends Query<?>> update(Function<Person_.Data, Person_.Data> changes) {
        return () -> Person_.update(changes).forId(entity("p1"));
    }

    /** An update of a1. */
    private static Supplier<? extends Query<?>> article(Function<Article_.Data, Article_.Data> changes) {
        return () -> Article_.update(changes).forId(entity("a1"));
    }

    static void define(Cases cases) {
        creates(cases.feature("create"));
        nested(cases.feature("create.nested"));
        updates(cases.feature("update"));
        bulk(cases.feature("update.bulk"));
        expressions(cases.feature("update.expression"));
        setChanges(cases.feature("update.set-change"));
        lists(cases.feature("mutation.lists"));
        upserts(cases.feature("upsert"));
        deletes(cases.feature("delete"));
        shapelessDeletes(cases.feature("delete.shapeless"));
    }

    private static void creates(Cases cases) {
        cases.query("literals", create(p -> p.name("Test Create").hobby("Chess")))
                .query("order", create(p -> p.hobby("Chess").name("Test Create")))
                .query("every-kind", create(p -> p.name("Moa")
                        .birthDate(Instant.parse("1990-05-17T00:00:00Z"))
                        .isRealPerson(true)
                        .nickNames("Mo", "M")))
                .query("reference", create(p -> p.name("Moa").bestFriend(entity("p2"))))
                .query("references", create(p -> p.friends(entity("p2"), entity("p3"))))
                .query("single-in-list", create(p -> p.set("nickNames", "Mo")))
                .query("empty-list", create(p -> p.name("Moa").friends()))
                .query("nothing", create(p -> p))
                .query("id", create(p -> p.name("Moa").withId("https://data.example.org/moa")))
                .query("id-reserved-key", create(p -> p.name("Moa").withId("https://data.example.org/moa")))
                .query(
                        "with-id",
                        () -> Person_.create(Person_.data().name("Moa").withId("https://data.example.org/moa")))
                .query("prefixed-ids", create(p -> p.withId("ex:moa")
                        .name("Moa")
                        .bestFriend(Ref.of("ex:jinx"))
                        .friends(Person_.data().withId("ex:quinn").name("Quinn"))))
                .query("with-prefixed-id", create(p -> p.name("Moa").withId("ex:moa")))
                .query("undefined", create(p -> p.name("Moa").unsetHobby()))
                .query("null", create(p -> p.name("Moa").set("hobby", null)))
                .query("expression", create(p -> p.name("Moa").birthDate(Expr.now())))
                .query("inherited", () -> Employee_.create(e -> e.name("Moa").department("Sales")))
                .query(
                        "constrained",
                        () -> Article_.create(a -> a.code("NL-12")
                                .title("Birds of the delta")
                                .status("draft")
                                .rating(4.5)
                                .wordCount(1200)
                                .tags("birds", "delta")
                                .published(false)
                                .publishedOn(LocalDate.of(2024, 3, 1))
                                .topics(field("Topic1"))
                                .license(field("CC0"))
                                .sources("field notes", entity("s1"))))
                .query("builder-iri", () -> DynamicShape.of("https://linked.cm/shape/core/Person")
                        .create(p -> p.set("name", "Moa")))
                // Descriptions are values: starting again is a new one.
                .query("last-set-wins", create(p -> Person_.data().hobby("Go")))
                .doesNotCompile("no-data", "a create takes the node", "Person_.create()", "no suitable method found")
                .doesNotCompile(
                        "unknown-property",
                        "there is a setter for every property, and no other",
                        "Person_.create(p -> p.nope(1))",
                        "cannot find symbol")
                .doesNotCompile(
                        "into",
                        NO_INTO,
                        "Person_.create(p -> p.name(\"Moa\")).into(\"urn:graph:a\")",
                        "cannot find symbol")
                .doesNotCompile(
                        "into-empty", NO_INTO, "Person_.create(p -> p.name(\"Moa\")).into(\"\")", "cannot find symbol");
    }

    private static void nested(Cases cases) {
        cases.query("object", create(p -> p.name("Moa").bestFriend(f -> f.name("Jinx"))))
                .query(
                        "list",
                        create(p -> p.friends(entity("p2"), Person_.data().name("New Friend"))))
                .query("deep", create(p -> p.name("A")
                        .bestFriend(b -> b.name("B").bestFriend(c -> c.name("C").friends(d -> d.name("D"))))))
                .query("id", create(p -> p.name("Moa").bestFriend(f -> f.withId("https://data.example.org/jinx")
                        .name("Jinx"))))
                .query("id-reserved-key", create(p -> p.name("Moa")
                        .bestFriend(
                                f -> f.withId("https://data.example.org/jinx").name("Jinx"))))
                .query("id-only", create(p -> p.name("Moa").bestFriend(Ref.of("https://data.example.org/jinx"))))
                .query("subclass", create(p -> p.name("Moa").pets(Dog_.data().guardDogLevel(3))))
                .query("subclass-with-id", create(p -> p.name("Moa")
                        .firstPet(Dog_.data().guardDogLevel(3).withId("https://data.example.org/rex"))))
                .query("same-shape", create(p -> p.name("Moa")
                        .bestFriend(Person_.data().name("Jinx"))))
                .query(
                        "shape-for-unshaped",
                        article(a -> a.mainTopic(Topic_.data().name("Birds"))))
                .query(
                        "owned",
                        article(a ->
                                a.sections(s -> s.heading("One").position(1).subsections(t -> t.heading("One.a")
                                        .position(1)))))
                .doesNotCompile(
                        "unshaped",
                        "a relation without a value shape takes a description that brings its shape",
                        "Article_.update(a -> a.mainTopic(t -> t.name(\"Birds\")))",
                        "NodeValue is not a functional interface")
                .refused("foreign-shape", create(p -> p.name("Moa")
                        .firstPet(Metric_.data().count(1))))
                .refused("unknown-nested", create(p -> p.bestFriend(f -> f.set("nope", 1))))
                .refused("nested-list", create(p -> p.set("friends", List.of(List.of(entity("p2"))))));
    }

    private static void updates(Cases cases) {
        cases.query("one", update(p -> p.hobby("Chess")))
                .query("string-id", () -> chess().forId("https://data.example.org/p1"))
                .query("prefixed-id", () -> chess().forId("ex:p1"))
                .query("blank-id", () -> chess().forId("_:b1"))
                .query("plain-id", () -> chess().forId("p1"))
                .query("several", update(p -> p.hobby("Chess").name("Moa").isRealPerson(false)))
                .query("unset-undefined", update(p -> p.unsetHobby()))
                .query("unset-null", update(p -> p.hobby((String) null)))
                .query("unset-set", update(p -> p.unsetFriends()))
                .query("replace-set", update(p -> p.friends(entity("p2"))))
                .query("replace-empty", update(p -> p.friends(List.of())))
                .query("replace-literals", update(p -> p.nickNames("Mo", "M")))
                .query("nested", update(p -> p.bestFriend(f -> f.name("Bestie"))))
                .query(
                        "nested-id",
                        update(p -> p.bestFriend(
                                f -> f.withId("https://data.example.org/bestie").name("Bestie"))))
                .query("prefixed-references", () -> Person_.update(p -> p.bestFriend(Ref.of("ex:p2"))
                                .addFriends(Ref.of("ex:p3"))
                                .removeFriends(Ref.of("ex:p4")))
                        .forId(Ref.of("ex:p1")))
                .query("reference", update(p -> p.bestFriend(entity("p2"))))
                .query("date", update(p -> p.birthDate(Instant.parse("2020-01-01T00:00:00Z"))))
                .query("nothing", update(p -> p))
                .query("partial", article(a -> a.status("published")))
                .query("builder", () -> Person_.update(Person_.data().hobby("Chess"))
                        .forId(entity("p1")))
                // A target is chosen once; what is said before it can be used again.
                .query("last-target-wins", () -> {
                    var changes = chess();
                    changes.forId(entity("p1"));
                    return changes.forId(entity("p2"));
                })
                .doesNotCompile(
                        "no-target",
                        "an update without a target is no query",
                        "Person_.update(p -> p.hobby(\"Chess\")).toJson()",
                        "cannot find symbol")
                .doesNotCompile(
                        "no-data", "an update takes the changes", "Person_.update()", "no suitable method found")
                .refused("top-level-id", update(p -> p.withId("https://data.example.org/p1")
                        .hobby("Chess")))
                .refused("unknown-prefix", () -> chess().forId("nope:p1"))
                .doesNotCompile(
                        "into",
                        NO_INTO,
                        "Person_.update(p -> p.hobby(\"Chess\")).forId(\"ex:p1\").into(\"urn:graph:a\")",
                        "cannot find symbol");
    }

    private static UpdateTarget<Person, Person_.Node> chess() {
        return Person_.update(p -> p.hobby("Chess"));
    }

    private static UpdateTarget<Person, Person_.Node> archived() {
        return Person_.update(p -> p.hobby("Archived"));
    }

    private static void bulk(Cases cases) {
        String everyone = "a write to every node takes no list, which it could only ignore";
        cases.query("all", () -> chess().forAll())
                .doesNotCompile(
                        "all-list",
                        everyone,
                        "Person_.update(p -> p.hobby(\"Chess\")).forAll(List.of(ref(\"urn:p1\")))",
                        "cannot be applied to given types")
                .doesNotCompile(
                        "all-empty-list",
                        everyone,
                        "Person_.update(p -> p.hobby(\"Chess\")).forAll(List.of())",
                        "cannot be applied to given types")
                .query("where", () -> archived().where(p -> p.hobby.eq("Chess")))
                .query("where-and", () -> archived()
                        .where(p -> p.hobby.eq("Chess").and(p.isRealPerson.eq(false))))
                .query("where-quantifier", () -> Person_.update(p -> p.hobby("Social"))
                        .where(p -> p.friends().some(f -> f.name.eq("Moa"))))
                .query("where-computed", () -> archived()
                        .where(p -> p.name.strlen().gt(3)))
                // No second target can follow in Java, so these are the queries that replacing results in.
                .query("one-after-one", () -> chess().forId(entity("p2")))
                .query("all-after-one", () -> chess().forAll())
                .query("where-after-all", () -> chess().forAll().where(p -> p.name.eq("Moa")))
                .query("where-node", () -> chess().where(p -> p.eq(entity("p1")).and(p.name.eq("Moa"))))
                .query("where-twice", () -> chess().where(p -> p.name.eq("Moa")).where(p -> p.hobby.eq("Go")))
                .doesNotCompile(
                        "where-after-one",
                        ONE_TARGET,
                        "Person_.update(p -> p.hobby(\"Chess\")).forId(\"ex:p1\").where(p -> p.name.eq(\"Moa\"))",
                        "cannot find symbol")
                .doesNotCompile(
                        "one-after-where",
                        ONE_TARGET,
                        "Person_.update(p -> p.hobby(\"Chess\")).where(p -> p.name.eq(\"Moa\")).forId(\"ex:p1\")",
                        "cannot find symbol")
                .doesNotCompile(
                        "all-after-where",
                        ONE_TARGET,
                        "Person_.update(p -> p.hobby(\"Chess\")).where(p -> p.name.eq(\"Moa\")).forAll()",
                        "cannot find symbol");
    }

    private static Supplier<? extends Query<?>> metric(BiFunction<Metric_.Data, Metric_.Node, Metric_.Data> changes) {
        return () -> Metric_.update(changes).forId(entity("m1"));
    }

    private static void expressions(Cases cases) {
        cases.query("callback", () -> Dog_.update((d, dog) -> d.guardDogLevel(dog.guardDogLevel.plus(1)))
                        .forId(entity("d1")))
                .query("mixed", () -> Person_.update((d, p) -> d.name("Bob").hobby(p.hobby.ucase()))
                        .forId(entity("p1")))
                .query("nested-path", () -> Person_.update(
                                (d, p) -> d.hobby(p.bestFriend().name.ucase()))
                        .forId(entity("p1")))
                .query("two-fields", () -> Person_.update(
                                (d, p) -> d.name(p.bestFriend().name.ucase())
                                        .hobby(p.bestFriend().hobby.lcase()))
                        .forId(entity("p1")))
                .query("now", update(p -> p.birthDate(Expr.now())))
                .query("if-then", metric((d, m) -> d.count(Expr.ifThen(m.count.gt(10), Expr.val(10), m.count.plus(1)))))
                .query("for-all", () -> Metric_.update((d, m) -> d.count(m.count.plus(1)))
                        .forAll())
                .query("where", () -> Metric_.update((d, m) -> d.count(m.count.plus(1)))
                        .where(m -> m.count.lt(10)))
                .query("dates", metric((d, m) -> d.count(m.joinedOn.year())))
                .query("aggregate", metric((d, m) -> d.count(Expr.count())))
                .query("size", metric((m, old) -> m.count(old.count.plus(old.scores.size()))));
    }

    private static void setChanges(Cases cases) {
        cases.query("add", update(p -> p.addFriends(entity("p2"))))
                .query("remove", update(p -> p.removeFriends(entity("p2"))))
                .query("both", update(p -> p.removeFriends(entity("p3")).addFriends(entity("p2"))))
                .query("single-add", update(p -> p.add("friends", entity("p2"))))
                .query("single-remove", update(p -> p.remove("friends", entity("p2"))))
                .query("add-nested", update(p -> p.addFriends(Person_.data().name("New"), entity("p2"))))
                .query("add-subclass", update(p -> p.addPets(Dog_.data().guardDogLevel(1))))
                .doesNotCompile(
                        "add-literals",
                        "only a relation with a value shape is changed by adding",
                        "Person_.update(p -> p.addNickNames(\"Mo\"))",
                        "cannot find symbol")
                .doesNotCompile(
                        "remove-literals",
                        "only a relation with a value shape is changed by removing",
                        "Person_.update(p -> p.removeNickNames(\"Mo\"))",
                        "cannot find symbol")
                .refused("other-key", update(p -> p.set("friends", Map.of("add", List.of(entity("p2")), "other", 1))));
    }

    private static void lists(Cases cases) {
        cases.query("literals", article(a -> a.keywords("b", "a", "b")))
                .query("nodes", article(a -> a.contributors(entity("p2"), entity("p1"))))
                .query("mixed", article(a -> a.references("Atlas", entity("p1"))))
                .query("numbers", article(a -> a.references(1, 2.5, true)))
                .query("empty", article(a -> a.keywords()))
                .query("unset", article(a -> a.unsetKeywords()))
                .query("chain", article(a -> a.set("extra", RdfList.of("a", entity("p1")))))
                .query(
                        "chain-base",
                        article(a -> a.set("extra", RdfList.at("https://data.example.org/list", "a", "b"))))
                .query("chain-empty", article(a -> a.set("extra", RdfList.of())))
                .refused("not-a-list", article(a -> a.set("keywords", "a")))
                .doesNotCompile(
                        "add",
                        "a list is replaced as a whole",
                        "Article_.update(a -> a.addKeywords(\"a\"))",
                        "cannot find symbol")
                .refused("node-in-literals", article(a -> a.set("keywords", List.of(entity("p1")))))
                .refused("literal-in-nodes", article(a -> a.set("contributors", List.of("p1"))))
                .query("date-member", article(a -> a.references(Instant.parse("2020-01-01T00:00:00Z"))));
    }

    private static void upserts(Cases cases) {
        cases.query("one", () -> Person_.upsert(p -> p.name("Moa")).forId(entity("p1")))
                .query("nested", () -> Person_.upsert(p -> p.name("Moa").bestFriend(f -> f.name("Jinx")))
                        .forId(entity("p1")))
                .query("set-change", () -> Person_.upsert(p -> p.addFriends(entity("p2")))
                        .forId(entity("p1")))
                .query("builder", () -> Person_.upsert(Person_.data().name("Moa"))
                        .forId("ex:p1"))
                .doesNotCompile(
                        "no-target",
                        "an upsert without a target is no query",
                        "Person_.upsert(p -> p.name(\"Moa\")).toJson()",
                        "cannot find symbol")
                .doesNotCompile(
                        "for-all",
                        "an upsert is for one node with a known id",
                        "Person_.upsert(p -> p.name(\"Moa\")).forAll()",
                        "cannot find symbol")
                .doesNotCompile(
                        "where",
                        "an upsert is for one node with a known id",
                        "Person_.upsert(p -> p.name(\"Moa\")).where(p -> p.name.eq(\"Moa\"))",
                        "cannot find symbol")
                .refused("top-level-id", () -> Person_.upsert(
                                p -> p.withId("https://data.example.org/p1").name("Moa"))
                        .forId(entity("p1")));
    }

    private static void deletes(Cases cases) {
        String everyone = "a delete of every node takes no list, which it could only ignore";
        cases.doesNotCompile(
                        "all-list",
                        everyone,
                        "Person_.deleteAll(List.of(ref(\"urn:p1\")))",
                        "cannot be applied to given types")
                .doesNotCompile(
                        "all-builder-list",
                        everyone,
                        "Person_.SHAPE.deleteAll(List.of())",
                        "cannot be applied to given types")
                .query("prefixed-reference", () -> Person_.delete(Ref.of("ex:p1")))
                .query("one", () -> Person_.delete(entity("p1")))
                .query("several", () -> Person_.delete(entity("p1"), entity("p2")))
                .query("strings", () -> Person_.delete("ex:p1", "https://data.example.org/p2"))
                .query("string", () -> Person_.delete("ex:p1"))
                .query("duplicate", () -> Person_.delete(entity("p1"), entity("p1")))
                .query("all", () -> Person_.deleteAll())
                .query("all-builder", () -> Person_.SHAPE.deleteAll())
                .query("where", () -> Person_.deleteWhere(p -> p.hobby.eq("Chess")))
                .query(
                        "where-builder",
                        () -> Person_.SHAPE.deleteWhere(p -> p.name.strlen().gt(3)))
                .query(
                        "where-quantifier",
                        () -> Person_.deleteWhere(p -> p.friends().none(f -> f.name.isDefined())))
                .query("builder-ids", () -> Person_.SHAPE.delete(List.of(entity("p1"))))
                .refused("none", () -> Person_.delete(List.of()))
                .doesNotCompile(
                        "no-mode", "a delete takes what to delete", "Person_.delete()", "no suitable method found")
                .doesNotCompile(
                        "into", NO_INTO, "Person_.delete(\"ex:p1\").into(\"urn:graph:a\")", "cannot find symbol")
                .query("where-after-all", () -> Person_.deleteAll().where(p -> p.name.eq("Moa")))
                .query("where-twice", () -> Person_.deleteWhere(p -> p.name.eq("Moa"))
                        .where(p -> p.hobby.eq("Go")))
                .doesNotCompile(
                        "all-after-where",
                        ONE_TARGET,
                        "Person_.deleteWhere(p -> p.name.eq(\"Moa\")).deleteAll()",
                        "cannot find symbol")
                .doesNotCompile(
                        "where-after-ids",
                        ONE_TARGET,
                        "Person_.delete(\"ex:p1\").where(p -> p.name.eq(\"Moa\"))",
                        "cannot find symbol");
    }

    private static void shapelessDeletes(Cases cases) {
        cases.query("one", () -> Shape_.delete(entity("p1")))
                .query("several", () -> Shape_.delete(entity("p1"), entity("p2")))
                .query("builder", () -> Mutation.deleteNodes("ex:p1"))
                .refused("none", () -> Shape_.delete(List.of()))
                .doesNotCompile(
                        "where",
                        "without a shape only nodes with a known id are deleted",
                        "Shape_.deleteWhere(p -> p.isIri())",
                        "cannot find symbol")
                .doesNotCompile(
                        "all",
                        "without a shape only nodes with a known id are deleted",
                        "Shape_.deleteAll()",
                        "cannot find symbol")
                .doesNotCompile(
                        "into", NO_INTO, "Shape_.delete(\"ex:p1\").into(\"urn:graph:a\")", "cannot find symbol");
    }
}
