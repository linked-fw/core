package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.fixtures.notes.Field.field;

import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Notice_;
import cm.linked.fixtures.notes.PressReleaseShape_;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.PathNode_;
import cm.linked.fixtures.people.Person_;
import cm.linked.fixtures.people.Pet_;
import cm.linked.query.BooleanExpression;
import cm.linked.query.Condition;
import cm.linked.query.DynamicShape;
import cm.linked.query.Expr;
import cm.linked.query.Query;
import cm.linked.query.SetCondition;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.function.Function;
import java.util.function.Supplier;

/** The {@code where.*} features: conditions. */
final class WhereCases {

    private static final String NO_CONDITION = "a node or a relation is no condition";

    private static final Instant IN_2000 = Instant.parse("2000-01-01T00:00:00Z");

    private WhereCases() {}

    /** The names of the people that meet a condition. */
    private static Supplier<? extends Query<?>> people(Function<Person_.Node, Condition> condition) {
        return () -> Person_.select(p -> p.name).where(condition);
    }

    /** The titles of the articles that meet a condition. */
    private static Supplier<? extends Query<?>> articles(Function<Article_.Node, Condition> condition) {
        return () -> Article_.select(a -> a.title).where(condition);
    }

    /** The same for properties by label, where the type that is asked for need not be the declared one. */
    private static Supplier<? extends Query<?>> untyped(Function<DynamicShape.Node, Condition> condition) {
        return () -> DynamicShape.of(Article_.SHAPE.definition())
                .select(a -> a.string("title"))
                .where(condition);
    }

    /** The counts of the metrics that meet a condition. */
    private static Supplier<? extends Query<?>> metrics(Function<Metric_.Node, Condition> condition) {
        return () -> Metric_.select(m -> m.count).where(condition);
    }

    /** The digits of the notices that meet a condition. */
    private static Supplier<? extends Query<?>> notices(Function<Notice_.Node, Condition> condition) {
        return () -> Notice_.select(n -> n.digits).where(condition);
    }

    static void define(Cases cases) {
        equality(cases.feature("where.equals"));
        compare(cases.feature("where.compare"));
        logic(cases.feature("where.logic"));
        oneOf(cases.feature("where.one-of"));
        existence(cases.feature("where.existence"));
        implicitSome(cases.feature("where.implicit-some"));
        size(cases.feature("where.size"));
        specialLabels(cases.feature("where.special-labels"));
        terms(cases.feature("where.terms"));
        cast(cases.feature("where.cast"));
        quantifiers(cases.feature("where.quantifiers"));
        quantifierLogic(cases.feature("where.quantifier-logic"));
        quantifierNesting(cases.feature("where.quantifier-nesting"));
        nodePath(cases.feature("where.node-path"));
        quantifierBare(cases.feature("where.quantifier-bare"));
    }

    private static void equality(Cases cases) {
        cases.query("string", people(p -> p.name.eq("Semmy")))
                .query("integer", metrics(m -> m.count.eq(42)))
                .query("decimal", () -> Metric_.select(m -> m.score).where(m -> m.score.eq(1.5)))
                .query("boolean", people(p -> p.isRealPerson.eq(true)))
                .query("boolean-false", people(p -> p.isRealPerson.eq(false)))
                .query("date-time", people(p -> p.birthDate.eq(Instant.parse("1990-05-17T08:30:15.250Z"))))
                .query("date", metrics(m -> m.joinedOn.eq(LocalDate.of(2020, 6, 15))))
                .query("date-with-time", metrics(m -> m.joinedOn.eq(Expr.val(Instant.parse("2024-12-31T14:30:00Z")))))
                .query("literal-by-node-kind", notices(n -> n.subtitle.eq("x")))
                .query("literal-by-node-kind-number", notices(n -> n.subtitle.eq(3)))
                .query("literal-by-node-kind-set", notices(n -> n.remarks.eq("x")))
                .query("node", people(p -> p.bestFriend().eq(entity("p3"))))
                .query("subject", people(p -> p.eq(entity("p1"))))
                .query("nested", people(p -> p.bestFriend().name.eq("Moa")))
                .query("nested-node", people(p -> p.bestFriend().bestFriend().eq(entity("p3"))))
                .query("empty-string", people(p -> p.name.eq("")))
                .query("path", people(p -> p.name.eq(p.hobby)))
                .query("path-nested", people(p -> p.name.eq(p.bestFriend().name)))
                .query("eq", metrics(m -> m.count.eq(42)))
                .query("complex-path", () -> PathNode_.select(n -> n.friendName).where(n -> n.friendName.eq("Bea")))
                .query(
                        "cast",
                        people(p -> p.firstPet().as(Dog_.SHAPE).guardDogLevel.eq(3)))
                .doesNotCompile(
                        "node-invalid",
                        "a relation compares with a reference to a node, not with a string",
                        "Person_.select(p -> p.name).where(p -> p.bestFriend().eq(\"p3\"))",
                        "String cannot be converted to NodeOperand");
    }

    private static void compare(Cases cases) {
        cases.query("neq", metrics(m -> m.count.neq(1)))
                .query("not-equals", metrics(m -> m.count.neq(1)))
                .query("neq-string", people(p -> p.name.neq("Alice")))
                .query("neq-boolean", people(p -> p.isRealPerson.neq(true)))
                .query("gt", metrics(m -> m.count.gt(1)))
                .query("greater-than", metrics(m -> m.count.gt(1)))
                .query("gte", metrics(m -> m.count.gte(1)))
                .query("greater-than-or-equal", metrics(m -> m.count.gte(1)))
                .query("lt", metrics(m -> m.count.lt(1)))
                .query("less-than", metrics(m -> m.count.lt(1)))
                .query("lte", metrics(m -> m.count.lte(1)))
                .query("less-than-or-equal", metrics(m -> m.count.lte(1)))
                .query("date", people(p -> p.birthDate.gt(IN_2000)))
                .query("date-gte", people(p -> p.birthDate.gte(IN_2000)))
                .query("string", people(p -> p.name.lt("M")))
                .query("string-gt", people(p -> p.name.gt("M")))
                .query("string-gte", people(p -> p.name.gte("M")))
                .query("string-lte", people(p -> p.name.lte("M")))
                .query("path", metrics(m -> m.score.gt(m.rating)))
                .query("nested", people(p -> p.bestFriend().birthDate.lte(IN_2000)))
                .query("range", metrics(m -> m.count.gte(1).and(m.count.lt(10))));
    }

    private static void logic(Cases cases) {
        cases.query("and", people(p -> p.name.eq("Moa").and(p.hobby.eq("Jogging"))))
                .query("and-operators", metrics(m -> m.count.gt(1).and(m.rating.lte(4.5))))
                .query("and-same-key", people(p -> p.name.eq("Moa").and(p.name.neq("Jinx"))))
                .query(
                        "and-three",
                        people(p -> p.name.eq("Moa").and(p.hobby.eq("Go")).and(p.isRealPerson.eq(true))))
                .query("and-four", people(p -> p.name.eq("Moa")
                        .and(p.hobby.eq("Go"))
                        .and(p.isRealPerson.eq(true))
                        .and(p.bestFriend().eq(entity("p1")))))
                .query("and-right-nested", people(p -> p.name.eq("Moa")
                        .and(p.hobby.eq("Go").and(p.isRealPerson.eq(true)))))
                .query("and-pairs", people(p -> p.name.eq("Moa")
                        .and(p.hobby.eq("Go"))
                        .and(p.bestFriend().name.eq("Jinx").and(p.isRealPerson.eq(true)))))
                .query("or", people(p -> p.name.eq("Moa").or(p.hobby.eq("Jogging"))))
                .query(
                        "or-three",
                        people(p -> p.name.eq("Moa").or(p.name.eq("Jinx")).or(p.name.eq("Quinn"))))
                .query(
                        "or-then-and",
                        people(p -> p.name.eq("Jinx").or(p.hobby.eq("Go")).and(p.isRealPerson.eq(true))))
                .query("or-of-ands", people(p -> p.name.eq("Jinx")
                        .and(p.hobby.eq("Go"))
                        .or(p.name.eq("Moa").and(p.hobby.eq("Chess")))))
                .query("not", people(p -> p.name.eq("Moa").not()))
                .query("not-function", people(p -> Expr.not(p.name.eq("Moa"))))
                .query(
                        "not-and",
                        people(p -> p.name.eq("Moa").and(p.hobby.eq("Go")).not()))
                .query(
                        "not-or",
                        people(p -> p.name.eq("Moa").or(p.hobby.eq("Go")).not()))
                .query("not-inside-and", people(p -> p.name.eq("Moa")
                        .and(p.hobby.eq("Go").not())))
                .query("or-inside-and", people(p -> p.name.eq("Moa")
                        .and(p.hobby.eq("Go").or(p.hobby.eq("Chess")))))
                .query("double-not", people(p -> p.name.eq("Moa").not().not()))
                .query("boolean-property", people(p -> p.isRealPerson.and(p.name.eq("Moa"))))
                .query("boolean-property-not", people(p -> p.isRealPerson.not()))
                .query("boolean-property-or", people(p -> p.isRealPerson.or(p.name.eq("Moa"))))
                .query("boolean-property-nested", people(p -> p.isRealPerson
                        .and(p.name.eq("Semmy"))
                        .or(p.hobby.eq("Chess").and(p.name.eq("Jinx")))))
                .query("boolean-property-not-and", people(p -> p.name.eq("Moa").and(p.isRealPerson.not())))
                .query("several-not", people(p -> p.friends().name.eq("Moa").not()))
                .query("several-some-neq", people(p -> p.friends().some(f -> f.name.neq("Moa"))))
                .query("several-literals-not", people(p -> p.nickNames.eq("S").not()))
                .query(
                        "several-double-not",
                        people(p -> p.nickNames.eq("S").not().not()))
                .query(
                        "several-not-or",
                        people(p -> p.nickNames.eq("S").or(p.name.eq("Moa")).not()))
                .query("several-not-field", () -> Person_.select(p -> p.nickNames)
                        .where(p -> p.nickNames.eq("X").not()))
                .query("boolean-property-alone", people(p -> p.isRealPerson))
                .query("boolean-property-last", people(p -> p.name.eq("Moa").and(p.isRealPerson)))
                .query("boolean-property-last-or", people(p -> p.name.eq("Moa").or(p.isRealPerson)))
                .query("boolean-property-both", articles(a -> a.published.and(a.published.not())))
                .query("boolean-property-path", people(p -> p.bestFriend().isRealPerson))
                .query("boolean-property-outer", people(p -> p.friends()
                        .some(f -> f.name.eq("Moa").and(p.isRealPerson))))
                .query("untyped-property", untyped(a -> a.string("title")
                        .eq("Dikes")
                        .and(a.value("legacyId").asBoolean())))
                .query(
                        "untyped-property-not",
                        untyped(a -> a.value("legacyId").asBoolean().not()))
                .refused("untyped-property-alone", untyped(a -> a.value("legacyId")
                        .asBoolean()))
                .refused("other-datatype", untyped(a -> a.bool("publishedOn")))
                .refused("other-datatype-last", untyped(a -> a.bool("published").and(a.bool("publishedOn"))))
                .refused(
                        "other-datatype-not", untyped(a -> a.bool("publishedOn").not()))
                .doesNotCompile(
                        "relation",
                        NO_CONDITION,
                        "Person_.select().where(p -> p.friends())",
                        "cannot be converted to Condition")
                .doesNotCompile(
                        "relation-last",
                        NO_CONDITION,
                        "Person_.select().where(p -> p.isRealPerson.and(p.bestFriend()))",
                        "cannot be converted to")
                .doesNotCompile(
                        "node", NO_CONDITION, "Person_.select().where(p -> p)", "cannot be converted to Condition");
    }

    private static void oneOf(Cases cases) {
        cases.query("strings", people(p -> p.hobby.oneOf("Chess", "Go")))
                .query("not-strings", people(p -> p.hobby.notOneOf("Golf")))
                .query("numbers", metrics(m -> m.count.oneOf(1, 2, 3.5)))
                .query("dates", people(p -> p.birthDate.oneOf(IN_2000, Instant.parse("2001-01-01T00:00:00Z"))))
                .query("nodes", people(p -> p.bestFriend().oneOf(entity("p1"), entity("p2"))))
                .query("nodes-and-literals", notices(n -> n.about().asValue().oneOf("x", field("About"))))
                .query("not-nodes", people(p -> p.bestFriend().notOneOf(entity("p1"))))
                .query("node-paths", people(p -> p.bestFriend().oneOf(p.firstPet(), p)))
                .query("subject", people(p -> p.oneOf(List.of(entity("p1"), entity("p2")))))
                .query("subject-not", people(p -> p.notOneOf(entity("p1"))))
                .query("computed-members", people(p -> p.name.oneOf(p.hobby.str(), Expr.val("Moa"))))
                .query("empty", people(p -> p.hobby.oneOf(List.of())))
                .query("computed", people(p -> p.name.lcase().oneOf("moa", "jinx")))
                .query("computed-not", people(p -> p.name.lcase().notOneOf("moa")))
                .query("negated", people(p -> p.hobby.oneOf("Chess").not()));
    }

    private static void existence(Cases cases) {
        cases.query("defined", people(p -> p.hobby.isDefined()))
                .query("not-defined", people(p -> p.hobby.isNotDefined()))
                .query("relation", people(p -> p.bestFriend().isDefined()))
                .query("relation-not", people(p -> p.bestFriend().isNotDefined()))
                .query("nested", people(p -> p.bestFriend().hobby.isDefined()))
                .query("and", people(p -> p.hobby.isDefined().and(p.name.eq("Moa"))))
                .query("or", people(p -> p.hobby.isNotDefined().or(p.hobby.eq("Chess"))));
    }

    private static void implicitSome(Cases cases) {
        cases.query("literal-set", people(p -> p.nickNames.eq("Sem")))
                .query("through-relation", people(p -> p.friends().name.eq("Moa")))
                .query("through-two", people(p -> p.friends().friends().name.eq("Moa")))
                .query("untyped-relation", () -> Article_.select(a -> a.title)
                        .where(a -> a.sources().eq(field("Archive"))))
                .query("relation-set", people(p -> p.friends().eq(entity("p2"))))
                .query(
                        "relation-set-not",
                        people(p -> p.friends().eq(entity("p2")).not()))
                .query(
                        "nested-relation-set",
                        people(p -> p.bestFriend().friends().eq(entity("p2"))));
    }

    private static void size(Cases cases) {
        cases.query("equals", people(p -> p.friends().size().eq(2)))
                .query("eq", people(p -> p.friends().size().eq(2)))
                .query("neq", people(p -> p.friends().size().neq(2)))
                .query("not-equals", people(p -> p.friends().size().neq(2)))
                .query("gt", people(p -> p.friends().size().gt(2)))
                .query("greater-than", people(p -> p.friends().size().gt(2)))
                .query("gte", people(p -> p.friends().size().gte(2)))
                .query("greater-than-or-equal", people(p -> p.friends().size().gte(2)))
                .query("lt", people(p -> p.friends().size().lt(2)))
                .query("less-than", people(p -> p.friends().size().lt(2)))
                .query("lte", people(p -> p.friends().size().lte(2)))
                .query("less-than-or-equal", people(p -> p.friends().size().lte(2)))
                .query("literal", people(p -> p.nickNames.size().gt(0)))
                .query("nested", people(p -> p.bestFriend().friends().size().gt(1)))
                .query("in-quantifier", people(p -> p.friends()
                        .some(f -> f.friends().size().gt(1))))
                .query("and", people(p -> p.friends().size().gt(1).and(p.name.eq("Moa"))))
                .query("against-property", metrics(m -> m.scores.size().gt(m.count)))
                .query("argument", metrics(m -> m.count.gt(m.scores.size())))
                .query("argument-equals", metrics(m -> m.count.eq(m.scores.size())))
                .refused(
                        "filtered",
                        people(p ->
                                p.friends().where(f -> f.name.eq("Moa")).size().gt(1)))
                .query(
                        "in-filter",
                        () -> Person_.select(
                                p -> p.friends().where(f -> f.friends().size().gt(1)).name))
                .query("not", people(p -> p.friends().size().gt(1).not()))
                .query("not-one-of", people(p -> p.friends().size().notOneOf(1, 2)))
                .query("one-of", people(p -> p.friends().size().oneOf(1, 2)))
                .query("second", people(p -> p.name.eq("Semmy")
                        .and(p.friends().size().gt(1))))
                .query("two-sizes", people(p -> p.friends().size().gt(p.nickNames.size())))
                .query("one-of-member", metrics(m -> m.count.oneOf(m.scores.size(), Expr.val(7))));
    }

    private static void specialLabels(Cases cases) {
        cases.query("type", people(p -> p.label.eq("Moa")))
                .query("type-property", people(p -> p.type().eq(field("Topic"))))
                .query("count-property", metrics(m -> m.count.gt(1).and(m.score.gt(1))));
    }

    private static void terms(Cases cases) {
        cases.query("subject-iri", people(p -> p.isIri()))
                .query("subject-blank", people(p -> p.isBlank()))
                .query("relation-iri", people(p -> p.bestFriend().isIri()))
                .query("relation-blank", people(p -> p.bestFriend().isBlank()))
                .query("not", people(p -> p.isIri().not()))
                .query("string-of-node", people(p -> p.str().startsWith("https://")))
                .query("string-of-relation", people(p -> p.bestFriend().str().contains("p2")));
    }

    private static void cast(Cases cases) {
        cases.query("path", people(p -> p.pets().as(Dog_.SHAPE).guardDogLevel.eq(2)))
                .query(
                        "declaring-shape",
                        notices(n ->
                                n.entries().as(PressReleaseShape_.SHAPE).status.eq("draft")))
                .query(
                        "quantifier-target",
                        notices(n -> n.entries().as(PressReleaseShape_.SHAPE).some(e -> e.status.eq("draft"))))
                .query("quantifier", people(p -> p.pets().as(Dog_.SHAPE).some(d -> d.guardDogLevel.gt(2))))
                .query("quantifier-every", people(p -> p.pets().as(Dog_.SHAPE).every(d -> d.guardDogLevel.eq(2))))
                .query("quantifier-none", people(p -> p.pets().as(Dog_.SHAPE).none(d -> d.guardDogLevel.eq(2))))
                .query("same-shape", people(p -> p.pets().as(Pet_.SHAPE).some(x -> x.isIri())))
                .query("nested-quantifier", people(p -> p.friends()
                        .some(f -> f.pets().as(Dog_.SHAPE).some(d -> d.guardDogLevel.gt(2)))))
                .query("inside-quantifier", people(p -> p.friends()
                        .some(f -> f.firstPet().as(Dog_.SHAPE).guardDogLevel.gt(2))))
                .query(
                        "employee",
                        () -> Person_.select(
                                p -> p.friends().as(Employee_.SHAPE).where(e -> e.department.eq("Sales")).name))
                .query(
                        "merged",
                        people(p ->
                                p.firstPet().as(Dog_.SHAPE).guardDogLevel.gt(2).and(p.name.eq("Moa"))))
                .query("two-segments", people(p -> p.bestFriend()
                        .as(Employee_.SHAPE)
                        .firstPet()
                        .as(Dog_.SHAPE)
                        .guardDogLevel
                        .gt(2)))
                .query("unshaped-relation", () -> Article_.select(a -> a.title)
                        .where(a -> a.license().as(Topic_.SHAPE).name.eq("CC0")))
                .query("computed", people(p -> p.firstPet()
                        .as(Dog_.SHAPE)
                        .guardDogLevel
                        .plus(1)
                        .gt(2)));
    }

    private static void quantifiers(Cases cases) {
        cases.query("untyped-relation", () -> Article_.select(a -> a.title)
                        .where(a -> a.sources().some(s -> s.label.eq("Archive"))))
                .query("untyped-relation-none", () -> Article_.select(a -> a.title)
                        .where(a -> a.sources().none(s -> s.label.eq("Archive"))))
                .query("some", people(p -> p.friends().some(f -> f.name.eq("Moa"))))
                .query("every", people(p -> p.friends().every(f -> f.name.eq("Moa"))))
                .query("none", people(p -> p.friends().none(f -> f.hobby.eq("Chess"))))
                .query("some-and", people(p -> p.friends()
                        .some(f -> f.name.eq("Moa").and(f.hobby.eq("Go")))))
                .query("every-or", people(p -> p.friends()
                        .every(f -> f.name.eq("Moa").or(f.name.eq("Jinx")))))
                .query("nested-path", people(p -> p.bestFriend().friends().some(f -> f.name.eq("Moa"))))
                .query("set-of-set", people(p -> p.friends().friends().some(f -> f.name.eq("Moa"))))
                .query("member-path", people(p -> p.friends()
                        .some(f -> f.bestFriend().name.eq("Moa"))))
                .query("member-itself", people(p -> p.friends().some(f -> f.eq(entity("p2")))))
                .query("member-one-of", people(p -> p.friends().some(f -> f.oneOf(entity("p2"), entity("p3")))))
                .query("member-defined", people(p -> p.friends().every(f -> f.hobby.isDefined())))
                .query("comparison", people(p -> p.friends().some(f -> f.birthDate.lt(IN_2000))))
                .query("outer-path", people(p -> p.friends().some(f -> f.name.eq(p.bestFriend().name))))
                .query("two-of-the-member", people(p -> p.friends()
                        .some(f -> f.name.eq("Moa").and(f.name.eq(f.hobby)))))
                .query(
                        "some-not",
                        people(p -> p.friends().some(f -> f.hobby.eq("Chess")).not()))
                .query(
                        "none-not",
                        people(p -> p.friends().none(f -> f.hobby.eq("Chess")).not()))
                .query(
                        "every-not",
                        people(p -> p.friends().every(f -> f.hobby.eq("Chess")).not()))
                .query("some-of-not", people(p -> p.friends()
                        .some(f -> f.hobby.eq("Chess").not())))
                .query("none-of-not", people(p -> p.friends()
                        .none(f -> f.hobby.eq("Chess").not())))
                .query("every-of-not", people(p -> p.friends()
                        .every(f -> f.hobby.eq("Chess").not())))
                .query("in-expression", people(p -> p.friends()
                        .some(f -> f.name.strlen().gt(3))))
                .doesNotCompile(
                        "not-a-condition",
                        "a property is not a condition",
                        "Person_.select(p -> p.name).where(p -> p.friends().some(f -> f.name))",
                        "StringPath cannot be converted to Condition")
                .query("boolean-property", people(p -> p.friends().some(f -> f.isRealPerson.and(f.name.eq("Moa")))))
                .query("boolean-property-every", people(p -> p.friends().none(f -> f.isRealPerson.not())))
                .query("boolean-property-alone", people(p -> p.friends().some(f -> f.isRealPerson)))
                .query("boolean-property-every-one", people(p -> p.friends().every(f -> f.isRealPerson)))
                .doesNotCompile(
                        "relation-alone",
                        NO_CONDITION,
                        "Person_.select().where(p -> p.friends().some(f -> f.friends()))",
                        "cannot be converted to Condition")
                .query("filtered-cast", people(p -> p.pets()
                        .as(Dog_.SHAPE)
                        .where(d -> d.guardDogLevel.gt(1))
                        .some(d -> d.bestFriend().isDefined())))
                .query("filtered-earlier", people(p -> chessFriends(p).friends().some(f -> f.name.eq("Moa"))))
                .query("filtered-equals", people(p -> chessFriends(p).eq(entity("p2"))))
                .query("filtered-every", people(p -> chessFriends(p).every(f -> f.name.eq("Moa"))))
                .query(
                        "filtered-every-not",
                        people(p -> chessFriends(p).every(f -> f.name.eq("Moa")).not()))
                .query("filtered-nested", people(p -> chessFriends(p)
                        .every(f -> f.friends().some(g -> g.name.eq("Moa")))))
                .query("filtered-none", people(p -> chessFriends(p).none(f -> f.name.eq("Moa"))))
                .refused("filtered-path", people(p -> chessFriends(p).name.eq("Moa")))
                .query("filtered-some", people(p -> chessFriends(p).some(f -> f.name.eq("Moa"))))
                .query("outer-alone", people(p -> p.friends().every(f -> p.name.eq("Moa"))))
                .query("outer-prebuilt", people(p -> {
                    BooleanExpression moa = p.name.eq("Moa");
                    return p.friends()
                            .some(f -> f.friends().some(g -> g.hobby.eq("Chess").and(moa)));
                }));
    }

    private static void quantifierLogic(Cases cases) {
        cases.query("and-condition", people(p -> hasJinx(p).and(p.name.eq("Semmy"))))
                .query("or-condition", people(p -> hasJinx(p).or(p.name.eq("Semmy"))))
                .query("and-quantifier", people(p -> hasJinx(p).and(p.pets().none(x -> x.isBlank()))))
                .query("and-same-relation", people(p -> hasJinx(p)
                        .and(p.friends().some(f -> f.name.eq("Moa")))))
                .query("or-quantifier", people(p -> hasJinx(p).or(p.friends().every(f -> f.name.eq("Moa")))))
                .query(
                        "chain-and",
                        people(p -> hasJinx(p).and(p.name.eq("Semmy")).and(p.hobby.eq("Go"))))
                .query("chain-mixed", people(p -> hasJinx(p)
                        .and(p.name.eq("Semmy"))
                        .or(p.hobby.eq("Go"))
                        .and(p.pets().some(x -> x.isIri()))))
                .query("and-pair", people(p -> hasJinx(p).and(p.name.eq("Semmy").and(p.hobby.eq("Go")))))
                .query("and-chain", people(p -> hasJinx(p)
                        .and(p.pets().some(x -> x.isIri()).or(p.name.eq("Semmy")))))
                .query("and-computed", people(p -> hasJinx(p)
                        .and(p.name.strlen().gt(3))))
                .query("not-and", people(p -> hasJinx(p).and(p.name.eq("Semmy")).not()))
                .query("not-or", people(p -> p.friends()
                        .none(f -> f.name.eq("Jinx"))
                        .or(p.name.eq("Semmy"))
                        .not()))
                .query("not-chain-quantifiers", people(p -> hasJinx(p)
                        .and(p.pets().every(x -> x.isIri()))
                        .not()))
                .query(
                        "not-unwraps",
                        people(p -> hasJinx(p).and(p.name.eq("Semmy").not()).not()))
                .query("not-chain-three", people(p -> hasJinx(p)
                        .and(p.name.eq("Semmy"))
                        .or(p.hobby.eq("Go"))
                        .not()))
                .query("not-twice", people(p -> Expr.not(hasJinx(p).and(p.name.eq("Semmy")))
                        .not()))
                // Core refuses this order. Here it is written the way core writes the other one.
                .query(
                        "and-boolean-property",
                        people(p -> p.friends().some(f -> f.name.eq("Jinx")).and(p.isRealPerson)))
                .doesNotCompile(
                        "and-relation",
                        NO_CONDITION,
                        "Person_.select().where(p -> p.friends().some(f -> f.isRealPerson).and(p.bestFriend()))",
                        "cannot be converted to Condition")
                .queryLike("condition-first", "where.quantifier-logic/and-condition", people(p -> p.name.eq("Semmy")
                        .and(hasJinx(p))))
                .queryLike("condition-first-or", "where.quantifier-logic/or-condition", people(p -> p.name.eq("Semmy")
                        .or(hasJinx(p))));
    }

    private static Person_.NodeSet chessFriends(Person_.Node p) {
        return p.friends().where(f -> f.hobby.eq("Chess"));
    }

    private static SetCondition hasJinx(Person_.Node p) {
        return p.friends().some(f -> f.name.eq("Jinx"));
    }

    private static void quantifierNesting(Cases cases) {
        cases.query("some-some", people(p -> p.friends().some(f -> f.friends().some(g -> g.name.eq("Moa")))))
                .query("some-none", people(p -> p.friends()
                        .some(f -> f.friends().none(g -> g.name.eq("Moa")))))
                .query("some-every", people(p -> p.friends()
                        .some(f -> f.friends().every(g -> g.name.eq("Moa")))))
                .query("every-some", people(p -> p.friends()
                        .every(f -> f.friends().some(g -> g.name.eq("Moa")))))
                .query("every-none", people(p -> p.friends()
                        .every(f -> f.friends().none(g -> g.name.eq("Moa")))))
                .query("every-every", people(p -> p.friends()
                        .every(f -> f.friends().every(g -> g.name.eq("Moa")))))
                .query("none-some", people(p -> p.friends()
                        .none(f -> f.friends().some(g -> g.name.eq("Moa")))))
                .query("none-none", people(p -> p.friends()
                        .none(f -> f.friends().none(g -> g.name.eq("Moa")))))
                .query("none-every", people(p -> p.friends()
                        .none(f -> f.friends().every(g -> g.name.eq("Moa")))))
                .query("three", people(p -> p.friends()
                        .some(f -> f.friends().some(g -> g.pets().some(x -> x.isIri())))))
                .query("chain-inside", people(p -> p.friends()
                        .some(f -> f.friends().some(g -> g.name.eq("Moa")).and(f.name.eq("Jinx")))))
                .query("chain-inside-every", people(p -> p.friends()
                        .every(f -> f.friends().some(g -> g.name.eq("Moa")).or(f.name.eq("Jinx")))))
                .query("chain-inside-none", people(p -> p.friends()
                        .none(f -> f.friends().some(g -> g.name.eq("Moa")).and(f.name.eq("Jinx")))));
    }

    private static void nodePath(Cases cases) {
        cases.query("path", people(p -> p.bestFriend().eq(p.firstPet())))
                .query("subject", people(p -> p.bestFriend().eq(p)))
                .query("subject-left", people(p -> p.eq(p.bestFriend())));
    }

    private static void quantifierBare(Cases cases) {
        cases.query("some", people(p -> p.friends().some()))
                .query("none", people(p -> p.friends().none()))
                .query(
                        "filtered-some",
                        people(p -> p.friends().where(f -> f.hobby.eq("Chess")).some()))
                .query(
                        "filtered-none",
                        people(p -> p.friends().where(f -> f.hobby.eq("Chess")).none()))
                .query("nested", people(p -> p.friends().some(f -> f.pets().none())))
                .query("earlier-none", people(p -> p.friends()
                        .where(f -> f.hobby.eq("Chess"))
                        .friends()
                        .none(f -> f.name.eq("Moa"))))
                .query("earlier-every", people(p -> p.friends()
                        .where(f -> f.hobby.eq("Chess"))
                        .friends()
                        .every(f -> f.name.eq("Moa"))))
                .query("earlier-equals", people(p -> p.friends()
                        .where(f -> f.hobby.eq("Chess"))
                        .friends()
                        .eq(entity("p2"))))
                .query("earlier-far", people(p -> p.friends()
                        .where(f -> f.hobby.eq("Chess"))
                        .bestFriend()
                        .friends()
                        .some(f -> f.name.eq("Moa"))))
                .query("earlier-outer", people(p -> p.friends()
                        .where(f -> f.hobby.neq(p.hobby))
                        .friends()
                        .some(g -> g.name.neq(p.name))))
                .refused("earlier-size", people(p -> p.friends()
                        .where(f -> f.hobby.eq("Chess"))
                        .friends()
                        .size()
                        .gt(1)));
    }
}
