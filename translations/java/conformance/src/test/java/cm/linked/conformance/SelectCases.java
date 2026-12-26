package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.fixtures.notes.Field.field;
import static cm.linked.query.Linked.fields;

import cm.linked.Ref;
import cm.linked.fixtures.inventory.Part_;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Notice_;
import cm.linked.fixtures.notes.PressReleaseShape_;
import cm.linked.fixtures.notes.Route_;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.PathNode_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import cm.linked.ontology.Graphs;
import cm.linked.query.DynamicShape;
import cm.linked.query.Exclusion;
import cm.linked.query.FieldSet;
import cm.linked.query.Fragment;
import cm.linked.query.Order;
import cm.linked.query.Query;
import cm.linked.query.Select;
import cm.linked.query.Selection;
import java.util.List;
import java.util.function.Function;
import java.util.function.Supplier;

/** The {@code select.*} features. */
final class SelectCases {

    /** The fields that a component shows of a person. */
    static final Fragment PERSON_CARD = Person_.select(p -> fields(p.name.as("name"), p.hobby.as("hobby")));

    private SelectCases() {}

    private static Supplier<? extends Query<?>> people(Function<Person_.Node, Selection> selection) {
        return () -> Person_.select(selection);
    }

    private static Select<Person, Person_.Node> names() {
        return Person_.select(p -> p.name);
    }

    private static Supplier<? extends Query<?>> namesWithout(Function<Person_.Node, Exclusion> excluded) {
        return () -> names().minus(excluded);
    }

    private static Supplier<? extends Query<?>> namesBy(Function<Person_.Node, Selection> keys) {
        return () -> names().orderBy(keys);
    }

    static void define(Cases cases) {
        all(cases.feature("select.all"));
        dynamic(cases.feature("select.builder"));
        cast(cases.feature("select.cast"));
        classRelation(cases.feature("select.class-relation"));
        combinations(cases.feature("select.combinations"));
        fieldKinds(cases.feature("select.fields"));
        graphs(cases.feature("select.graphs"));
        inlineFilter(cases.feature("select.inline-filter"));
        listRefusals(cases.feature("select.list-refusals"));
        minus(cases.feature("select.minus"));
        nestedPaging(cases.feature("select.nested-paging"));
        named(cases.feature("select.object"));
        paging(cases.feature("select.paging"));
        preload(cases.feature("select.preload"));
        size(cases.feature("select.size"));
        sort(cases.feature("select.sort"));
        subselect(cases.feature("select.subselect"));
        target(cases.feature("select.target"));
        type(cases.feature("select.type"));
    }

    private static void all(Cases cases) {
        cases.query("shape", () -> Person_.selectAll())
                .query("subclass", () -> Employee_.selectAll())
                .query("three-levels", () -> PressReleaseShape_.selectAll())
                .query("builder", () -> Metric_.SHAPE.selectAll())
                .query("relation", people(p -> p.bestFriend().selectAll()))
                .query("relation-set", people(p -> p.friends().selectAll()))
                .query("cast", people(p -> p.pets().as(Dog_.SHAPE).selectAll()))
                .query(
                        "filtered",
                        people(p -> p.friends().where(f -> f.name.eq("Moa")).selectAll()))
                .query("no-properties", () -> Part_.selectAll());
    }

    private static void dynamic(Cases cases) {
        cases.query("labels", () -> Person_.select(FieldSet.of(Person_.SHAPE, "name", "friends")))
                .query("shape-iri", () -> DynamicShape.of("https://linked.cm/shape/core/Person")
                        .select(p -> p.string("name")))
                .query("iri-callback", () -> DynamicShape.of("https://linked.cm/shape/core/Person")
                        .select(p -> p.string("name"))
                        .where(p -> p.string("name").eq("Moa")))
                .query("fieldset", () -> Person_.select(FieldSet.of(Person_.SHAPE, "name", "friends.name")))
                .query("replaced", () -> names().select(p -> p.hobby))
                // A second where adds to the first in Java, so this is the query that replacing results in.
                .query("where-replaced", () -> names().where(p -> p.name.eq("Moa"))
                        .where(p -> p.hobby.eq("Chess")))
                .query("everything", () -> names().from("urn:graph:a")
                        .minus(Employee_.SHAPE)
                        .orderBy(p -> p.name)
                        .where(p -> p.hobby.eq("Chess"))
                        .forIds(entity("p1"), entity("p2"))
                        .offset(5)
                        .limit(10))
                .refused("unknown-shape", () -> DynamicShape.of("https://example.org/shape/Unknown")
                        .select(p -> p.string("name")))
                .refused("unknown-label", () -> Person_.select(FieldSet.of(Person_.SHAPE, "nope")))
                .doesNotCompile(
                        "unknown-property",
                        "the model has a member for every property, and no other",
                        "Person_.select(p -> p.nope)",
                        "cannot find symbol")
                .doesNotCompile(
                        "unknown-nested",
                        "the model has a member for every property, and no other",
                        "Person_.select(p -> p.bestFriend().nope)",
                        "cannot find symbol")
                .query("where-or", () -> names().where(p -> p.name.eq("Moa"))
                        .where(p -> p.hobby.eq("Chess").or(p.hobby.eq("Go"))))
                .query("where-quantifier", () -> names().where(p -> p.name.eq("Semmy"))
                        .where(p -> p.friends().some(f -> f.name.eq("Jinx"))))
                .query("where-three", () -> names().where(p -> p.name.eq("Moa"))
                        .where(p -> p.hobby.eq("Chess"))
                        .where(p -> p.birthDate.isDefined()));
    }

    private static void cast(Cases cases) {
        cases.query("set", people(p -> p.pets().as(Dog_.SHAPE).guardDogLevel))
                .query("same-shape", () -> names().where(
                                p -> p.bestFriend().as(Person_.SHAPE).name.eq("Moa")))
                .query("behind-set", () -> Article_.select(a -> a.title)
                        .where(a -> a.related().topics().as(Topic_.SHAPE).some(t -> t.name.eq("Birds"))))
                .query("single", people(p -> p.firstPet().as(Dog_.SHAPE).guardDogLevel))
                .query("inherited-property", people(p -> p.pets().as(Dog_.SHAPE).bestFriend()))
                .query("alone", people(p -> p.pets().as(Dog_.SHAPE)))
                .query("nested", people(p -> p.bestFriend().firstPet().as(Dog_.SHAPE).guardDogLevel))
                .query("to-employee", people(p -> p.friends().as(Employee_.SHAPE).department))
                .query("deeper-shape", () -> Article_.select(a -> a.related().as(PressReleaseShape_.SHAPE).contacts))
                .query("declaring-shape", () -> Notice_.select(n -> n.entries().as(PressReleaseShape_.SHAPE).status))
                .query("subselect-empty", people(p -> p.pets().as(Dog_.SHAPE).select(d -> fields())))
                .query(
                        "subselect-empty-limit",
                        people(p ->
                                p.pets().as(Dog_.SHAPE).select(d -> fields()).limit(2)))
                .query("unrelated-base", () -> Article_.select(a -> a.license().as(Topic_.SHAPE).name))
                .query(
                        "subselect",
                        people(p -> p.pets().as(Dog_.SHAPE).select(d -> fields(d.guardDogLevel, d.bestFriend()))))
                .query("subselect-named", people(p -> p.pets()
                        .as(Dog_.SHAPE)
                        .select(d -> d.guardDogLevel.as("level"))
                        .as("dogs")))
                .query("filter", people(p -> p.pets().as(Dog_.SHAPE).where(d -> d.guardDogLevel.gt(2)).guardDogLevel))
                .query("filter-then-subselect", people(p -> p.pets()
                        .as(Dog_.SHAPE)
                        .where(d -> d.guardDogLevel.gt(2))
                        .select(d -> d.guardDogLevel)))
                .query(
                        "two-casts",
                        people(p ->
                                p.bestFriend().as(Employee_.SHAPE).firstPet().as(Dog_.SHAPE).guardDogLevel));
    }

    private static void classRelation(Cases cases) {
        cases.query("relation", () -> Article_.select(a -> fields(a.topics(), a.mainTopic())))
                .query("root-properties", () -> Article_.select(a -> fields(a.topics().label, a.mainTopic().label)))
                .query("path", () -> Article_.select(a -> a.topics().as(Topic_.SHAPE).name))
                .query("path-single", () -> Article_.select(a -> a.mainTopic().as(Topic_.SHAPE).name))
                .query(
                        "subselect",
                        () -> Article_.select(a -> a.topics().as(Topic_.SHAPE).select(t -> t.name)))
                .query("subselect-root", () -> Article_.select(a -> a.topics().select(t -> t.label)))
                .query(
                        "filter",
                        () -> Article_.select(a -> a.topics().as(Topic_.SHAPE).where(t -> t.name.eq("Birds")).name))
                .query("quantifier", () -> Article_.select(a -> a.title)
                        .where(a -> a.topics().as(Topic_.SHAPE).some(t -> t.name.eq("Birds"))))
                .query("nested-quantifier", () -> Article_.select(a -> a.title)
                        .where(a -> a.topics().as(Topic_.SHAPE).some(t -> t.broader()
                                .every(b -> b.name.eq("Nature")))))
                .query("equals", () -> Article_.select(a -> a.title)
                        .where(a -> a.topics().eq(field("Topic1"))))
                .query("sort", () -> Article_.select(a -> a.title)
                        .orderBy(a -> a.topics().as(Topic_.SHAPE).name))
                .doesNotCompile(
                        "own-property",
                        "a relation without a value shape has the properties every node has; a cast gives more",
                        "Article_.select(a -> a.topics().name)",
                        "cannot find symbol");
    }

    private static void combinations(Cases cases) {
        cases.query("subselect-three", people(p -> p.friends().select(f -> fields(f.name, f.hobby, f.birthDate))))
                .query("subselect-single-three", people(p -> p.bestFriend()
                        .select(f -> fields(f.name, f.hobby, f.isRealPerson))))
                .query(
                        "path-and-subselect",
                        people(p -> fields(
                                p.name, p.friends().select(f -> fields(f.name.as("name"), f.hobby.as("hobby"))))))
                .query(
                        "two-subselects",
                        people(p -> fields(
                                p.friends().select(f -> f.name.as("name")),
                                p.bestFriend().select(f -> f.hobby.as("hobby")))))
                .query("subselect-one", () -> Person_.select(
                                p -> p.friends().select(f -> fields(f.name.as("name"), f.hobby.as("hobby"))))
                        .where(p -> p.eq(entity("p1")))
                        .one())
                .query("minus-chain", () -> names().minus(Employee_.SHAPE).minus(p -> p.hobby.eq("Chess")))
                .query("minus-mixed", namesWithout(p -> fields(p.hobby, p.bestFriend().name)))
                .query("computed-named", people(p -> p.name.strlen().as("nameLen")))
                .query("computed-nested", people(p -> p.bestFriend().name.ucase()))
                .query("computed-in-list", people(p -> fields(p.name, p.name.strlen())))
                .query("named-where-computed", () -> named().where(
                                p -> p.name.strlen().gt(5)))
                .query("named-where-arithmetic", () -> named().where(
                                p -> p.name.strlen().plus(10).lt(100)))
                .query("named-where-range", () -> named().where(
                                p -> p.name.strlen().gt(5).and(p.name.strlen().lt(20))))
                .query("named-where-mixed", () -> named().where(
                                p -> p.name.eq("Bob").and(p.name.strlen().gt(3))))
                .query("named-where-nested", () -> named().where(
                                p -> p.bestFriend().name.strlen().gt(3)))
                .query("computed-field-and-where", () -> Person_.select(
                                p -> fields(p.name.as("name"), p.name.strlen().as("nameLen")))
                        .where(p -> p.name.strlen().gt(2)))
                .query("report", SelectCases::report);
    }

    private static Select<Person, Person_.Node> named() {
        return Person_.select(p -> p.name.as("name"));
    }

    private static Query<?> report() {
        return Article_.select(a -> fields(
                        a.title.as("title"),
                        a.wordCount.as("words"),
                        a.wordCount.gt(1000).as("long"),
                        a.author()
                                .select(p -> fields(
                                        p.name.as("name"), p.friends().size().as("friends")))
                                .as("author"),
                        a.sections()
                                .where(s -> s.position.gt(0))
                                .select(s -> fields(s.heading, s.subsections().select(sub -> sub.heading)))
                                .orderBy(s -> s.position)
                                .limit(20)
                                .as("sections"),
                        a.topics().as(Topic_.SHAPE).select(t -> t.name).as("topics"),
                        a.keywords.as("keywords"),
                        a.rating.max().as("best")))
                .where(a -> a.status
                        .oneOf("draft", "published")
                        .and(a.author().name.eq("Moa"))
                        .and(a.title.contains("delta")))
                .minus(a -> a.published.eq(false))
                .orderBy(a -> fields(a.publishedOn, a.title.lcase()), Order.DESC)
                .limit(10)
                .offset(20)
                .from("urn:graph:a", "urn:graph:b");
    }

    private static void fieldKinds(Cases cases) {
        cases.query("none", () -> Person_.select())
                .query("literal", people(p -> p.name))
                .query("literal-array", people(p -> fields(p.name)))
                .query("literals", people(p -> fields(p.hobby, p.name, p.birthDate, p.isRealPerson)))
                .query("literal-set", people(p -> p.nickNames))
                .query("relation", people(p -> p.bestFriend()))
                .query("relation-set", people(p -> p.friends()))
                .query("nested", people(p -> p.bestFriend().name))
                .query("nested-set", people(p -> p.friends().name))
                .query("deep", people(p -> p.friends().bestFriend().bestFriend().name))
                .query(
                        "mixed",
                        people(p -> fields(
                                p.name,
                                p.friends(),
                                p.bestFriend().name,
                                p.friends().friends().name)))
                .query("same-relation", people(p -> fields(p.bestFriend().name, p.bestFriend().hobby)))
                .query("duplicate", people(p -> fields(p.name, p.name)))
                .query("subject", people(p -> fields(p, p.name)))
                .query(
                        "every-datatype",
                        () -> Metric_.select(m -> fields(m.score, m.rating, m.views, m.count, m.joinedOn, m.scores)))
                .query(
                        "complex-paths",
                        () -> PathNode_.select(n -> fields(
                                n.friendName,
                                n.contact,
                                n.knownByName,
                                n.reportNames,
                                n.knowsChainNames,
                                n.maybeKnownNames)))
                .query(
                        "path-forms",
                        () -> Route_.select(r -> fields(
                                r.iri,
                                r.prefixed,
                                r.sequence,
                                r.alternative,
                                r.previous().iri,
                                r.zeroOrMore(),
                                r.negated().previous(),
                                r.grouped,
                                r.bracketed)))
                .query("list", () -> Article_.select(a -> fields(a.keywords, a.contributors, a.references)))
                .query("list-nested", () -> Article_.select(a -> a.related().keywords))
                .query(
                        "inherited",
                        () -> PressReleaseShape_.select(r -> fields(r.title, r.code, r.contacts, r.author().name)))
                .query("root-shape-properties", people(p -> fields(p.label, p.type())))
                .query("empty-list", people(p -> fields()));
    }

    private static void graphs(Cases cases) {
        cases.query("one", () -> names().from("https://data.example.org/graph/a"))
                .query("several", () -> names().from(
                                "https://data.example.org/graph/b",
                                "https://data.example.org/graph/a",
                                "https://data.example.org/graph/b"))
                .query("portable", () -> names().from(
                                Graphs.default_, Graphs.union, Graphs.allOntologies, Graphs.allShapes, Graphs.registry))
                .query("urn", () -> names().from("urn:graph:a"))
                .query("last", () -> names().from("urn:graph:a")
                        .where(p -> p.name.eq("Moa"))
                        .orderBy(p -> p.name)
                        .limit(1))
                .query("replaced", () -> names().from("urn:graph:a").from("urn:graph:b"))
                .refused("empty", () -> names().from())
                .refused("relative", () -> names().from("graph/a"))
                .refused("spaces", () -> names().from("https://data.example.org/graph a"));
    }

    private static void inlineFilter(Cases cases) {
        cases.query("relation", people(p -> p.friends().where(f -> f.name.eq("Moa"))))
                .query("then-path", people(p -> p.friends().where(f -> f.name.eq("Moa")).name))
                .query("second-segment", people(p -> p.bestFriend().friends().where(f -> f.name.eq("Moa")).hobby))
                .query(
                        "first-of-three",
                        people(p -> p.friends().where(f -> f.name.eq("Moa")).bestFriend().hobby))
                .query(
                        "subselect",
                        people(p -> p.friends().where(f -> f.hobby.eq("Chess")).select(f -> fields(f.name, f.hobby))))
                .query("nested-subselects", people(p -> p.friends()
                        .where(f -> f.name.eq("Moa"))
                        .select(f -> fields(
                                f.name,
                                f.friends().where(g -> g.name.eq("Jinx")).select(g -> g.hobby.as("hobby"))))))
                .query(
                        "named",
                        people(p -> p.friends().where(f -> f.name.eq("Moa")).as("moas")))
                .query("and", people(p -> p.friends()
                        .where(f -> f.name.eq("Moa").and(f.hobby.eq("Jogging")))))
                .query(
                        "expression",
                        people(p -> p.friends().where(f -> f.name.strlen().gt(3)).name))
                .query(
                        "quantifier",
                        people(p -> p.friends().where(f -> f.friends().some(g -> g.name.eq("Moa"))).name))
                .query("literal", people(p -> p.hobby.where(h -> h.eq("Jogging"))))
                .query("literal-nested", people(p -> p.bestFriend().hobby.where(h -> h.eq("Jogging"))))
                .query("member-itself", people(p -> p.friends().where(f -> f.eq(entity("p2"))).name))
                .query("member-one-of", people(p -> p.friends().where(f -> f.oneOf(entity("p2"), entity("p3"))).name))
                .query(
                        "count",
                        people(p -> p.friends().where(f -> f.hobby.eq("Chess")).size()))
                .refused("twice", people(p -> p.friends()
                        .where(f -> f.name.eq("Moa"))
                        .friends()
                        .where(f -> f.name.eq("Jinx"))))
                .doesNotCompile(
                        "not-a-condition",
                        "a property is not a condition",
                        "Person_.select(p -> p.friends().where(f -> f.name))",
                        "StringPath cannot be converted to Condition")
                .query(
                        "boolean-property",
                        people(p -> p.friends().where(f -> f.isRealPerson.and(f.name.eq("Moa"))).name))
                .refused(
                        "computed",
                        people(p -> p.hobby.where(h -> h.eq("Go")).strlen().as("len")))
                .query("count-first-segment", people(p -> p.friends()
                        .where(f -> f.name.eq("Moa"))
                        .friends()
                        .size()))
                .query(
                        "count-named",
                        people(p -> fields(
                                p.friends().size().as("all"),
                                p.friends().where(f -> f.name.eq("Moa")).size().as("moas"))))
                .query("count-second-segment", people(p -> p.bestFriend()
                        .friends()
                        .where(f -> f.name.eq("Moa"))
                        .size()))
                .query("count-subselect", people(p -> p.friends()
                        .select(f -> fields(
                                f.name.as("name"),
                                f.friends().where(g -> g.name.eq("Moa")).size().as("moas")))))
                .query("outer-path", people(p -> p.friends().where(f -> f.name.eq(p.name)).name))
                .query(
                        "outer-subselect",
                        people(p -> p.friends().where(f -> f.hobby.eq(p.hobby)).select(f -> f.name)))
                .query("outer-nested", people(p -> p.friends()
                        .select(f -> f.friends().where(g -> g.name.eq(p.name).or(g.name.eq(f.name))).name)))
                .query("outer-count", people(p -> p.friends()
                        .where(f -> f.hobby.eq(p.hobby))
                        .size()
                        .as("n")));
    }

    private static void listRefusals(Cases cases) {
        String reason = "a list is read as a whole, so its path can only be selected";
        cases.doesNotCompile(
                        "equals",
                        reason,
                        "Article_.select(a -> a.title).where(a -> a.keywords.eq(\"x\"))",
                        "cannot find symbol")
                .doesNotCompile(
                        "one-of",
                        reason,
                        "Article_.select(a -> a.title).where(a -> a.keywords.oneOf(\"x\"))",
                        "cannot find symbol")
                .doesNotCompile(
                        "count-distinct",
                        reason,
                        "Article_.select(a -> a.contributors.countDistinct())",
                        "cannot find symbol")
                .doesNotCompile(
                        "select", reason, "Article_.select(a -> a.contributors.select(c -> c))", "cannot find symbol")
                .doesNotCompile(
                        "where",
                        reason,
                        "Article_.select(a -> a.contributors.where(c -> c.isIri()))",
                        "cannot find symbol")
                .doesNotCompile(
                        "as", reason, "Article_.select(a -> a.contributors.as(Person_.SHAPE))", "cannot be converted");
    }

    private static void minus(Cases cases) {
        cases.query("shape", () -> names().minus(Employee_.SHAPE))
                .query("condition", namesWithout(p -> p.hobby.eq("Chess")))
                .query("condition-and", namesWithout(p -> p.hobby.eq("Chess").and(p.name.eq("Moa"))))
                .query("condition-quantifier", namesWithout(p -> p.friends().some(f -> f.name.eq("Moa"))))
                .query("condition-term", namesWithout(p -> p.isBlank()))
                .query("property", namesWithout(p -> p.hobby))
                .query("properties", namesWithout(p -> fields(p.hobby, p.nickNames)))
                .query("nested", namesWithout(p -> fields(p.bestFriend().name)))
                .query(
                        "nested-mixed",
                        namesWithout(p -> fields(p.hobby, p.bestFriend().friends().name)))
                .query("relation", namesWithout(p -> p.friends()))
                .query("inherited", () -> Employee_.select(e -> e.name).minus(e -> fields(e.name, e.hobby)))
                .query("several", () -> names().minus(Employee_.SHAPE)
                        .minus(p -> p.hobby.eq("Chess"))
                        .minus(p -> p.friends()))
                .refused("filtered-path", () -> names().minus(p -> p.friends().where(f -> f.hobby.eq("Go"))))
                .query("size", () -> names().minus(p -> p.friends().size().gt(1)));
    }

    private static void nestedPaging(Cases cases) {
        cases.query("limit", people(p -> p.friends().select(f -> f.name).limit(3)))
                .query(
                        "limit-offset",
                        people(p -> p.friends().select(f -> f.name).limit(3).offset(6)))
                .query(
                        "order-label",
                        people(p -> p.friends().select(f -> f.name).orderBy(f -> f.name)))
                .query(
                        "order-direction",
                        people(p -> p.friends().select(f -> f.name).orderBy(f -> f.hobby, Order.DESC)))
                .query(
                        "order-list",
                        people(p -> p.friends().select(f -> f.name).orderBy(f -> fields(f.hobby, f.name), Order.DESC)))
                .query(
                        "order-callback",
                        people(p -> p.friends().select(f -> f.name).orderBy(f -> f.birthDate, Order.DESC)))
                .query(
                        "order-callback-list",
                        people(p -> p.friends().select(f -> f.name).orderBy(f -> fields(f.hobby, f.name))))
                .query("everything", people(p -> p.friends()
                        .where(f -> f.hobby.eq("Chess"))
                        .select(f ->
                                fields(f.name.as("name"), f.friends().size().as("friends")))
                        .orderBy(f -> f.name, Order.DESC)
                        .limit(5)
                        .offset(10)
                        .as("top")))
                .query("two-levels", people(p -> p.friends()
                        .select(f -> fields(
                                f.name,
                                f.friends()
                                        .select(g -> g.name)
                                        .orderBy(q -> q.name)
                                        .limit(2)))
                        .limit(4)))
                .query("zero", people(p -> p.friends().select(f -> f.name).limit(0)))
                .refused(
                        "limit-negative",
                        people(p -> p.friends().select(f -> f.name).limit(-1)))
                .refused(
                        "order-outer",
                        people(p -> p.friends().select(f -> f.name).orderBy(f -> p.name)))
                .refused(
                        "order-path",
                        people(p -> p.friends().select(f -> f.name).orderBy(f -> f.bestFriend().name)))
                .refused("order-filtered", people(p -> p.friends()
                        .select(f -> f.name)
                        .orderBy(f -> f.friends().where(g -> g.name.eq("Moa")))));
    }

    private static void named(Cases cases) {
        cases.query("names", people(p -> fields(p.name.as("title"), p.hobby.as("pastime"))))
                .query("same-name", people(p -> p.name.as("name")))
                .query(
                        "nested",
                        people(p -> fields(
                                p.bestFriend().name.as("friendName"),
                                p.friends().name.as("names"))))
                .query(
                        "relation",
                        people(p ->
                                fields(p.bestFriend().as("friend"), p.friends().as("all"))))
                .query("subject", people(p -> fields(p.as("person"), p.name.as("name"))))
                .query("key-order", people(p -> fields(p.name.as("z"), p.hobby.as("a"), p.birthDate.as("m"))))
                .query(
                        "unusual-keys",
                        people(p -> fields(
                                p.name.as("first name"),
                                p.hobby.as("größe"),
                                p.birthDate.as("a.b"),
                                p.isRealPerson.as("\"q\""))));
    }

    private static void paging(Cases cases) {
        cases.query("limit", () -> names().limit(10))
                .query("offset", () -> names().offset(20))
                .query("both", () -> names().offset(20).limit(10))
                .query("zero", () -> names().limit(0).offset(0))
                .query("last-wins", () -> names().limit(10).limit(3))
                .doesNotCompile(
                        "limit-fraction",
                        "a number of nodes is a whole number",
                        "Person_.select().limit(1.5)",
                        "possible lossy conversion")
                .refused("limit-negative", () -> names().limit(-1))
                .refused("offset-negative", () -> names().offset(-1));
    }

    private static void preload(Cases cases) {
        cases.query("field", people(p -> fields(p.hobby, p.bestFriend().preloadFor(PERSON_CARD))))
                .query("field-min", people(p -> p.bestFriend()
                        .preloadFor(Person_.select(f -> f.nickNames.min().as("first")))))
                .query("field-set", people(p -> p.friends().preloadFor(PERSON_CARD)))
                .query("fieldset-component", people(p -> p.bestFriend()
                        .preloadFor(FieldSet.of(Person_.SHAPE, "name", "hobby"))))
                .query("builder", () -> names().preload("bestFriend", PERSON_CARD))
                .query("builder-two", () -> Person_.select()
                        .preload("friends", PERSON_CARD)
                        .preload("bestFriend", PERSON_CARD)
                        .select(FieldSet.of(Person_.SHAPE, "name")))
                .query("builder-alone", () -> Person_.select().preload("bestFriend", PERSON_CARD))
                .query(
                        "filtered",
                        people(p -> p.friends().where(f -> f.hobby.eq("Chess")).preloadFor(PERSON_CARD)));
    }

    private static void size(Cases cases) {
        cases.query("relation", people(p -> p.friends().size()))
                .query("literal", people(p -> p.nickNames.size()))
                .query("nested", people(p -> p.friends().friends().size()))
                .query("named", people(p -> p.friends().size().as("numFriends")))
                .query("subselect", people(p -> p.friends()
                        .select(f ->
                                fields(f.name.as("name"), f.friends().size().as("numFriends")))))
                .query(
                        "two",
                        people(p -> fields(
                                p.friends().size().as("friends"),
                                p.nickNames.size().as("nicks"))))
                // A name given with as(…) is always the name of the field here, so there is no label to lose.
                .query("label", people(p -> p.friends().size()));
    }

    private static void sort(Cases cases) {
        cases.query("ascending", namesBy(p -> p.name))
                .query("descending", () -> names().orderBy(p -> p.name, Order.DESC))
                .query("several", () -> names().orderBy(p -> fields(p.hobby, p.name), Order.DESC))
                .query("nested", namesBy(p -> p.bestFriend().name))
                .query("relation", namesBy(p -> p.bestFriend()))
                .query("subject", namesBy(p -> p))
                .query("subject-last", namesBy(p -> fields(p.name, p)))
                .query("old-name", () -> names().orderBy(p -> p.name, Order.DESC))
                .query("expression", () -> names().orderBy(p -> p.hobby.strlen(), Order.DESC))
                .query("expression-and-path", namesBy(p -> fields(p.hobby.lcase(), p.name)))
                .query("filtered", namesBy(p -> p.friends().where(f -> f.name.eq("Anna")).hobby))
                .query("filtered-second", () -> names().orderBy(
                                p -> p.bestFriend().friends().where(f -> f.name.eq("Anna")).hobby, Order.DESC))
                .query(
                        "filtered-and",
                        namesBy(p -> p.friends().where(f -> f.name.eq("Anna").and(f.hobby.eq("Chess"))).birthDate))
                .query(
                        "filtered-cast",
                        namesBy(p -> p.pets().as(Dog_.SHAPE).where(d -> d.guardDogLevel.gt(1)).guardDogLevel))
                .query("filtered-class-relation", () -> Article_.select(a -> a.title)
                        .orderBy(a -> a.topics().as(Topic_.SHAPE).where(t -> t.name.eq("Birds")).name))
                .query("cast", namesBy(p -> p.firstPet().as(Dog_.SHAPE).guardDogLevel))
                .query("replaced", () -> names().orderBy(p -> p.hobby).orderBy(p -> p.name))
                .refused("aggregate", namesBy(p -> p.friends().size()))
                .doesNotCompile(
                        "string",
                        "a sort key is a path or an expression",
                        "Person_.select(p -> p.name).orderBy(p -> \"name\")",
                        "String cannot be converted to Selection")
                .refused("nothing", namesBy(p -> null));
    }

    private static void subselect(Cases cases) {
        cases.query("one", people(p -> p.friends().select(f -> f.name)))
                .query("list", people(p -> p.friends().select(f -> fields(f.name, f.hobby))))
                .query("single-valued", people(p -> p.bestFriend().select(f -> fields(f.name, f.hobby))))
                .query("object", people(p -> p.friends().select(f -> fields(f.name.as("name"), f.hobby.as("pastime")))))
                .query(
                        "named",
                        people(p -> p.friends().select(f -> f.name.as("name")).as("circle")))
                .query("nested", people(p -> p.friends().select(f -> f.bestFriend()
                        .select(b -> b.friends().select(x -> fields(x.name.as("name"), x.hobby.as("hobby")))))))
                .query(
                        "siblings",
                        people(p -> fields(
                                p.name,
                                p.friends().select(f -> f.name.as("name")),
                                p.bestFriend().select(f -> f.hobby))))
                .query("nested-path-inside", people(p -> p.friends()
                        .select(f -> fields(f.bestFriend().name, f.pets()))))
                .query("after-path", people(p -> p.bestFriend().friends().select(f -> f.name)))
                .query("empty", people(p -> p.friends().select(f -> fields())))
                .query("absent-items", people(p -> p.friends().select(f -> fields(f.name, null, null, f.hobby))))
                .query("member-itself", people(p -> p.friends().select(f -> fields(f.as("friend"), f.name.as("name")))))
                .query(
                        "across-packages",
                        () -> Article_.select(a -> a.author().select(p -> fields(p.name, p.bestFriend().name))))
                .query(
                        "subclass",
                        () -> Employee_.select(
                                e -> e.bestFriend().select(b -> fields(b.name.as("name"), b.department.as("dept")))))
                .query("outer-computed", people(p -> p.friends()
                        .select(f -> f.name.concat(p.name).as("both"))))
                .query("outer-path", people(p -> p.friends().select(f -> fields(f.name, p.name))))
                .query("outer-named", people(p -> p.friends().select(f -> fields(f.name.as("name"), p.name.as("of")))))
                .query("outer-through", people(p -> p.friends()
                        .select(f -> p.bestFriend().name.as("mate"))))
                .query("outer-two", people(p -> p.friends()
                        .select(f -> f.friends().select(g -> fields(p.name.as("a"), f.name.as("b"), g.name.as("c"))))))
                .refused("outer-relation", people(p -> p.friends().select(f -> fields(f.name, p.bestFriend()))))
                .refused("outer-set", people(p -> p.friends().select(f -> fields(f.name, p.nickNames))))
                .refused("outer-node", people(p -> p.friends().select(f -> fields(f.name.as("name"), p.as("of")))))
                .refused("outer-size", people(p -> p.friends()
                        .select(f ->
                                fields(f.name.as("name"), p.friends().size().as("n")))))
                .query(
                        "twice",
                        people(p -> fields(
                                p.friends().select(f -> f.name).as("names"),
                                p.friends().select(f -> f.hobby).as("hobbies"))))
                .query(
                        "twice-filtered",
                        people(p -> fields(
                                p.friends()
                                        .where(f -> f.hobby.eq("Chess"))
                                        .select(f -> f.name)
                                        .as("players"),
                                p.friends()
                                        .where(f -> f.hobby.eq("Jogging"))
                                        .select(f -> f.name)
                                        .as("others"))));
    }

    private static void target(Cases cases) {
        cases.query("reference", () -> names().forId(entity("p1")))
                .query("string", () -> names().forId("https://data.example.org/p1"))
                .query("prefixed", () -> names().forId("ex:p1"))
                .query("scheme", () -> names().forId("urn:person:p1"))
                .query("reference-not-expanded", () -> names().forId(Ref.of("ex:p1")))
                .query("null", () -> names().forId((String) null))
                .query("several", () -> names().forIds(entity("p1"), entity("p2")))
                .query("several-strings", () -> names().forIds(
                                "ex:p1", entity("p2").id()))
                .query("several-none", () -> names().forIds(List.of()))
                .query("all-after-one", () -> names().forId(entity("p1")).forAll())
                .query("one-after-several", () -> names().forIds(entity("p1")).forId(entity("p2")))
                .query("after-null", () -> names().forId((String) null).forId(entity("p1")))
                .query("null-after-one", () -> names().forId(entity("p1")).forId((String) null))
                .query("null-after-several", () -> names().forIds(entity("p1")).forId((String) null))
                .query("several-after-null", () -> names().forId((String) null).forIds(entity("p1")))
                .query("all-after-null", () -> names().forId((String) null).forAll())
                .query("one-after-one", () -> names().forId(entity("p1")).forId(entity("p2")))
                .query("several-after-one", () -> names().forId(entity("p1")).forIds(entity("p2")))
                .query("several-after-several", () -> names().forIds(entity("p1"))
                        .forIds(entity("p2")))
                .query("all-after-several", () -> names().forIds(entity("p1")).forAll())
                .query("none-after-one", () -> names().forId(entity("p1")).forIds(List.of()))
                .query("one-after-none", () -> names().forIds(List.of()).forId(entity("p1")))
                .query("all-after-none", () -> names().forIds(List.of()).forAll())
                .query("null-after-none", () -> names().forIds(List.of()).forId((String) null))
                .query("none-first", () -> names().forIds(List.of()).one())
                .query("several-repeated", () -> names().forIds(entity("p1"), entity("p1")))
                .query("several-after-first", () -> names().one().forIds(entity("p1"), entity("p2")))
                .query("several-first", () -> names().forIds(entity("p1"), entity("p2"))
                        .one())
                .query("for-after-limit", () -> names().limit(5).forId(entity("p1")))
                .query("one", () -> names().one())
                .query("one-filtered", () -> names().where(p -> p.eq(entity("p1")))
                        .one())
                .query("one-sorted", () -> names().orderBy(p -> p.name, Order.DESC)
                        .one())
                .query("one-after-limit", () -> names().limit(5).one())
                .query("limit-after-one", () -> names().one().limit(5))
                .query("all-after-first", () -> names().limit(5).one().forAll())
                .refused("unknown-prefix", () -> names().forId("nope:p1"))
                .refused("no-iri", () -> names().forId("p1"));
    }

    private static void type(Cases cases) {
        cases.query("subject", people(p -> fields(p.name, p.rdfType())))
                .query("named", people(p -> p.rdfType().as("kind")))
                .query(
                        "nested",
                        people(p -> fields(p.bestFriend().rdfType(), p.friends().rdfType())))
                .query("subselect", people(p -> p.friends().select(f -> fields(f.name, f.rdfType()))))
                .query("label", () -> Person_.select(FieldSet.of(Person_.SHAPE, "name", "$type")))
                .query("where", () -> names().where(p -> p.rdfType().eq(field("Topic"))))
                .query("where-both", () -> names().where(
                                p -> p.rdfType().eq(field("A")).and(p.rdfType().eq(field("B")))))
                .query("where-not", () -> names().where(
                                p -> p.rdfType().eq(field("Topic")).not()))
                .query("where-some", () -> names().where(p -> p.rdfType().some(t -> t.oneOf(field("A"), field("B")))))
                .query("where-none", () -> names().where(p -> p.rdfType().none(t -> t.eq(field("Topic")))))
                .query("where-nested", () -> names().where(
                                p -> p.friends().rdfType().eq(field("Topic"))))
                .query("where-in-quantifier", () -> names().where(p ->
                        p.friends().some(f -> f.rdfType().eq(field("Topic")).and(f.name.eq("Moa")))))
                .query("sort", namesBy(p -> p.bestFriend().rdfType()));
    }
}
