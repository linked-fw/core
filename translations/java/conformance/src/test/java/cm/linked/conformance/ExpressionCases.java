package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.query.Linked.fields;

import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.Condition;
import cm.linked.query.Expr;
import cm.linked.query.Query;
import cm.linked.query.Selection;
import java.util.function.Function;
import java.util.function.Supplier;

/** The {@code expr.*} features: values that are computed. */
final class ExpressionCases {

    private ExpressionCases() {}

    /** One computed field of every person, called x. */
    private static Supplier<? extends Query<?>> person(Function<Person_.Node, Selection.Item> computed) {
        return () -> Person_.select(p -> computed.apply(p).as("x"));
    }

    /** One computed field of every metric, called x. */
    private static Supplier<? extends Query<?>> metric(Function<Metric_.Node, Selection.Item> computed) {
        return () -> Metric_.select(m -> computed.apply(m).as("x"));
    }

    /** The names of the people that meet a condition. */
    private static Supplier<? extends Query<?>> people(Function<Person_.Node, Condition> condition) {
        return () -> Person_.select(p -> p.name).where(condition);
    }

    static void define(Cases cases) {
        aggregates(cases.feature("expr.aggregates"));
        arithmetic(cases.feature("expr.arithmetic"));
        compare(cases.feature("expr.compare"));
        date(cases.feature("expr.date"));
        computedFields(cases.feature("expr.fields"));
        functions(cases.feature("expr.functions"));
        hash(cases.feature("expr.hash"));
        absent(cases.feature("expr.null"));
        string(cases.feature("expr.string"));
        type(cases.feature("expr.type"));
        where(cases.feature("expr.where"));
    }

    private static void aggregates(Cases cases) {
        cases.query("count-distinct", person(p -> p.hobby.countDistinct()))
                .query("count-distinct-relation", person(p -> p.bestFriend().countDistinct()))
                .query("min", () -> Person_.select(p -> p.nickNames.min().as("first")))
                .query("max", () -> Metric_.select(m -> m.scores.max().as("best")))
                .query(
                        "min-max",
                        () -> Metric_.select(m ->
                                fields(m.scores.min().as("low"), m.scores.max().as("high"))))
                .query("min-single", metric(m -> m.score.min()))
                .query(
                        "subselect",
                        () -> Person_.select(
                                p -> p.friends().select(f -> f.nickNames.min().as("first"))))
                .query("where", () -> Metric_.select(m -> m.count)
                        .where(m -> m.scores.max().gt(10)))
                .query(
                        "arithmetic",
                        () -> Metric_.select(m ->
                                m.scores.max().minus(m.scores.min()).round().as("spread")))
                .query(
                        "arithmetic-all",
                        () -> Metric_.select(m -> fields(
                                m.scores.max().plus(1).as("a"),
                                m.scores.max().times(2).as("b"),
                                m.scores.max().divide(2).as("c"),
                                m.scores.max().abs().as("d"),
                                m.scores.max().ceil().as("e"),
                                m.scores.max().floor().as("f"))));
    }

    private static void arithmetic(Cases cases) {
        cases.query("plus", metric(m -> m.count.plus(1)))
                .query("minus", metric(m -> m.count.minus(1)))
                .query("times", metric(m -> m.count.times(2.5)))
                .query("divide", metric(m -> m.count.divide(4)))
                .query("abs", metric(m -> m.score.abs()))
                .query("round", metric(m -> m.score.round()))
                .query("ceil", metric(m -> m.score.ceil()))
                .query("floor", metric(m -> m.score.floor()))
                .query("power", metric(m -> m.count.power(3)))
                .query("power-one", metric(m -> m.count.power(1)))
                .query("power-of-computed", metric(m -> m.count.plus(1).power(2)))
                .query("chain", metric(m -> m.count.plus(10).times(2).minus(1)))
                .query("other-property", metric(m -> m.score.times(m.rating)))
                .query("nested-argument", metric(m -> m.score.times(m.rating.plus(1))))
                .query(
                        "nested-path",
                        () -> Article_.select(
                                a -> a.wordCount.plus(a.author().name.strlen()).as("x")))
                .refused("power-zero", metric(m -> m.count.power(0)))
                .doesNotCompile(
                        "power-fraction",
                        "the exponent is an int",
                        "Metric_.select(m -> m.count.power(1.5))",
                        "possible lossy conversion from double to int")
                .refused("power-large", metric(m -> m.count.power(21)));
    }

    private static void compare(Cases cases) {
        cases.query("equals", () -> Person_.select(p -> p.name.eq("Moa").as("isMoa")))
                .query(
                        "node-equals",
                        () -> Person_.select(
                                p -> p.bestFriend().eq(entity("p3")).as("isBest")))
                .query("neq", metric(m -> m.count.neq(1)))
                .query("gt", metric(m -> m.count.gt(1)))
                .query("gte", metric(m -> m.count.gte(1)))
                .query("lt", metric(m -> m.count.lt(1)))
                .query("lte", metric(m -> m.count.lte(1)))
                .query("one-of", person(p -> p.hobby.oneOf("Chess", "Go")))
                .query("not-one-of", person(p -> p.hobby.notOneOf("Chess")))
                .query("and-or-not", person(p -> p.name.eq("Moa")
                        .and(p.hobby.eq("Go").or(p.isRealPerson.eq(true)))
                        .not()))
                .query(
                        "boolean-logic",
                        () -> Person_.select(p -> fields(
                                p.isRealPerson.and(p.name.eq("Moa")).as("x"),
                                p.isRealPerson.not().as("y"))));
    }

    private static void date(Cases cases) {
        cases.query("year", person(p -> p.birthDate.year()))
                .query("month", person(p -> p.birthDate.month()))
                .query("day", person(p -> p.birthDate.day()))
                .query("hours", person(p -> p.birthDate.hours()))
                .query("minutes", person(p -> p.birthDate.minutes()))
                .query("seconds", person(p -> p.birthDate.seconds()))
                .query("timezone", person(p -> p.birthDate.timezone()))
                .query("tz", person(p -> p.birthDate.tz()))
                .query("date-property", metric(m -> m.joinedOn.year()))
                .query("where", people(p -> p.birthDate.year().gte(2000)));
    }

    private static void computedFields(Cases cases) {
        cases.query("unnamed", () -> Person_.select(p -> p.name.strlen()))
                .query("unnamed-list", () -> Person_.select(p -> fields(p.name, p.name.strlen(), p.hobby.ucase())))
                .query(
                        "named",
                        () -> Person_.select(
                                p -> fields(p.name.as("name"), p.name.strlen().as("len"))))
                .query("nested-path", person(p -> p.bestFriend().name.ucase()))
                .query(
                        "subselect",
                        () -> Person_.select(p -> p.friends()
                                .select(f -> fields(
                                        f.name.as("name"), f.name.strlen().as("len")))))
                .query(
                        "subselect-list",
                        () -> Person_.select(p -> p.friends().select(f -> fields(f.name, f.name.strlen()))))
                .query(
                        "subselect-deep",
                        () -> Person_.select(p -> p.friends().select(f -> f.bestFriend()
                                .select(b -> b.name.concat("!").as("x")))))
                .query(
                        "cast",
                        person(p -> p.firstPet().as(Dog_.SHAPE).guardDogLevel.plus(1)))
                .query("sort-cast", () -> Person_.select(p -> p.name)
                        .orderBy(p -> p.firstPet().as(Dog_.SHAPE).guardDogLevel.plus(1)))
                .query(
                        "size-argument",
                        () -> Article_.select(
                                a -> a.wordCount.plus(a.sections().size()).as("total")))
                .query("update-cast", () -> Person_.update((p, old) -> p.hobby(
                                old.firstPet().as(Dog_.SHAPE).guardDogLevel.str()))
                        .forId(entity("p1")));
    }

    private static void functions(Cases cases) {
        cases.query(
                        "now",
                        () -> Person_.select(
                                p -> fields(p.name.as("name"), Expr.now().as("at"))))
                .query("now-where", people(p -> p.birthDate.lt(Expr.now())))
                .query(
                        "concat",
                        person(p -> Expr.concat(
                                p.name.str(), " & ", p.bestFriend().name.ucase())))
                .query(
                        "first-defined",
                        person(p -> Expr.firstDefined(p.hobby.str(), p.name.str(), Expr.val("Unknown"))))
                .query("if-then", person(p -> Expr.ifThen(p.name.eq("Moa"), "yes", "no")))
                .query(
                        "if-then-nested",
                        metric(m -> Expr.ifThen(m.count.gt(10), m.count.minus(10), Expr.ifThen(m.count.gt(5), 1, 0))))
                .query("if-then-where", people(p -> Expr.ifThen(p.name.eq("Quinn"), Expr.val("quinn"), p.hobby.str())
                        .eq("quinn")))
                .query("not", person(p -> Expr.not(p.name.eq("Moa"))))
                .query("concat-properties", person(p -> Expr.concat(p.name, " ", p.hobby)))
                .query(
                        "first-defined-size",
                        person(p -> Expr.firstDefined(p.friends().size(), Expr.val(0))))
                .query("if-then-property", person(p -> Expr.ifThen(p.isRealPerson, p.name, p.hobby)))
                .query("not-property", people(p -> Expr.not(p.isRealPerson)))
                .query("computed-argument", person(p -> p.name.ucase().concat(p.hobby)))
                .query("computed-argument-size", people(p -> p.name.strlen()
                        .gt(p.friends().size())))
                .query("relation-argument", person(p -> Expr.firstDefined(p.bestFriend(), p.firstPet())))
                .query("count", () -> Person_.select(p -> Expr.count().as("n")))
                .doesNotCompile(
                        "concat-one",
                        "concat takes two values or more",
                        "Person_.select(p -> Expr.concat(p.name.str()))",
                        "method concat in class Expr cannot be applied to given types")
                .doesNotCompile(
                        "first-defined-one",
                        "coalesce takes two values or more",
                        "Person_.select(p -> Expr.firstDefined(p.name.str()))",
                        "method firstDefined in class Expr cannot be applied to given types");
    }

    private static void hash(Cases cases) {
        cases.query("md5", person(p -> p.name.md5()))
                .query("sha256", person(p -> p.name.sha256()))
                .query("sha512", person(p -> p.name.sha512()));
    }

    private static void absent(Cases cases) {
        cases.query("defined", person(p -> p.hobby.isDefined()))
                .query("not-defined", person(p -> p.hobby.isNotDefined()))
                .query(
                        "relation-defined",
                        () -> Person_.select(p -> fields(
                                p.bestFriend().isDefined().as("x"),
                                p.bestFriend().isNotDefined().as("y"))))
                .query("default", person(p -> p.hobby.defaultTo("none")))
                .query("default-path", person(p -> p.hobby.defaultTo(p.name)))
                .query("default-where", people(p -> p.hobby.defaultTo("none").eq("none")));
    }

    private static void string(Cases cases) {
        cases.query("concat", person(p -> p.name.concat(" says hello")))
                .query("concat-many", person(p -> p.name.concat(" (", p.hobby, ")")))
                .query("contains", people(p -> p.name.contains("em")))
                .query("starts-with", people(p -> p.name.startsWith("S")))
                .query("ends-with", people(p -> p.name.endsWith("y")))
                .query("contains-path", people(p -> p.name.contains(p.hobby)))
                .query("substr", person(p -> p.name.substr(2)))
                .query("substr-length", person(p -> p.name.substr(2, 3)))
                .query("before", person(p -> p.name.before(" ")))
                .query("after", person(p -> p.name.after(" ")))
                .query("replace", person(p -> p.name.replace("a", "b")))
                .query("replace-flags", person(p -> p.name.replace("^A", "b", "i")))
                .query("replace-empty-flags", person(p -> p.name.replace("a", "b", "")))
                .query("matches", people(p -> p.name.matches("^S.*y$")))
                .query("matches-flags", people(p -> p.name.matches("^s", "ims")))
                .query("ucase", person(p -> p.name.ucase()))
                .query("lcase", person(p -> p.name.lcase()))
                .query("strlen", person(p -> p.name.strlen()))
                .query("encode-for-uri", person(p -> p.name.encodeForUri()))
                .refused("bad-flag", people(p -> p.name.matches("a", "g")))
                .refused("bad-replace-flag", person(p -> p.name.replace("a", "b", "x")));
    }

    private static void type(Cases cases) {
        cases.query("str", metric(m -> m.count.str()))
                .query(
                        "str-node",
                        () -> Person_.select(p ->
                                fields(p.str().as("x"), p.bestFriend().str().as("y"))))
                .query("iri", person(p -> p.name.iri()))
                .query(
                        "is-iri",
                        () -> Person_.select(p -> fields(
                                p.name.isIri().as("x"),
                                p.isIri().as("y"),
                                p.bestFriend().isIri().as("z"))))
                .query(
                        "is-blank",
                        () -> Person_.select(p -> fields(
                                p.name.isBlank().as("x"),
                                p.isBlank().as("y"),
                                p.bestFriend().isBlank().as("z"))))
                .query("is-literal", person(p -> p.name.isLiteral()))
                .query("is-numeric", metric(m -> m.count.isNumeric()))
                .query("lang", person(p -> p.name.lang()))
                .query("datatype", metric(m -> m.count.datatype()))
                .query("lang-where", people(p -> p.name.lang().eq("en")));
    }

    private static void where(Cases cases) {
        cases.query("length", people(p -> p.name.strlen().gt(5)))
                .query("equals", people(p -> p.name.lcase().eq("moa")))
                .query("right-side", people(p -> p.name.eq(p.hobby.ucase())))
                .query(
                        "and-two",
                        people(p -> p.name.strlen().gt(5).and(p.name.strlen().lt(20))))
                .query("and-mixed", people(p -> p.name.eq("Bob")
                        .and(p.name.strlen().gt(3))))
                .query("or-mixed", people(p -> p.name.strlen().gt(3).or(p.name.eq("Bob"))))
                .query("chain", people(p -> p.name.substr(1, 1).ucase().eq("S")))
                .query("nested", people(p -> p.bestFriend().name.strlen().gt(3)))
                .query("not", people(p -> p.name.contains("x").not()))
                .query("compare-computed", people(p -> p.name.strlen().gt(p.hobby.strlen())));
    }
}
