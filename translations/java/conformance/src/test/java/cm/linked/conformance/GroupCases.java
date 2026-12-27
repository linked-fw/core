package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.fixtures.notes.Field.field;
import static cm.linked.query.Linked.fields;

import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Notice_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.AnyExpression;
import cm.linked.query.BooleanExpression;
import cm.linked.query.Context;
import cm.linked.query.Expr;
import cm.linked.query.GroupedSelect;
import cm.linked.query.Order;
import cm.linked.query.Query;
import cm.linked.query.Row;
import cm.linked.query.Select;
import cm.linked.query.Selection;
import java.time.Instant;
import java.util.List;
import java.util.function.Function;
import java.util.function.Supplier;

/** The {@code group-by} features. */
final class GroupCases {

    private GroupCases() {}

    /** Hobbies, with the number of people that have them. */
    private static Select<Person, Person_.Node> hobbies() {
        return Person_.select(p -> fields(p.hobby.as("hobby"), Expr.count().as("n")));
    }

    /** Hobbies, with another value of the people that have them. */
    private static Supplier<? extends Query<?>> hobbiesWith(Function<Person_.Node, Selection> field) {
        return () ->
                Person_.select(p -> fields(p.hobby.as("hobby"), field.apply(p))).groupBy("hobby");
    }

    /** The number of people for each value of a key. */
    private static Supplier<? extends Query<?>> countBy(String name, Function<Person_.Node, Selection.Item> key) {
        return () -> Person_.select(
                        p -> fields(key.apply(p).as(name), Expr.count().as("n")))
                .groupBy(name);
    }

    /** The same, for the values that meet a condition. */
    private static Supplier<? extends Query<?>> countBy(
            String name,
            Function<Person_.Node, Selection.Item> key,
            Function<AnyExpression, BooleanExpression> condition) {
        return () -> Person_.select(
                        p -> fields(key.apply(p).as(name), Expr.count().as("n")))
                .groupBy(name)
                .having(name, condition);
    }

    /** The last birthday of the real people, and of the others. Nobody of the others has one. */
    private static GroupedSelect<Row> lastByReal() {
        return Person_.select(
                        p -> fields(p.isRealPerson.as("real"), p.birthDate.max().as("last")))
                .groupBy("real");
    }

    static void define(Cases cases) {
        groups(cases.feature("group-by"));
        refusals(cases.feature("group-by.refusals"));
    }

    private static void groups(Cases cases) {
        cases.query("count", () -> hobbies().groupBy("hobby"))
                .query("nobody", () -> hobbies().forIds(List.of()).groupBy("hobby"))
                .query("two-keys", () -> Person_.select(p -> fields(
                                p.hobby.as("hobby"),
                                p.isRealPerson.as("real"),
                                Expr.count().as("n")))
                        .groupBy("real", "hobby"))
                .query("key-only", () -> Person_.select(p -> p.hobby.as("hobby"))
                        .groupBy("hobby"))
                .query("relation-key", countBy("friend", p -> p.bestFriend()))
                .query("nested-key", countBy("hobby", p -> p.bestFriend().hobby))
                .query("set-key", countBy("nick", p -> p.nickNames))
                .query("subject-key", () -> Person_.select(
                                p -> fields(p.as("person"), p.friends().size().as("n")))
                        .groupBy("person"))
                .query("type-key", countBy("kind", p -> p.rdfType()))
                .query("cast-key", countBy("level", p -> p.firstPet().as(Dog_.SHAPE).guardDogLevel))
                .query("count-distinct", hobbiesWith(p -> p.name.countDistinct().as("names")))
                .query("size", hobbiesWith(p -> p.friends().size().as("friends")))
                .query("min-max", () -> Person_.select(p -> fields(
                                p.hobby.as("hobby"),
                                p.birthDate.min().as("first"),
                                p.birthDate.max().as("last")))
                        .groupBy("hobby"))
                .query("max", hobbiesWith(p -> p.birthDate.max().as("last")))
                .query(
                        "arithmetic",
                        hobbiesWith(p -> Expr.count().plus(1).times(2).as("n")))
                .query("having", () -> hobbies().groupBy("hobby").having("n", n -> n.gt(1)))
                .query("having-key", () -> hobbies().groupBy("hobby").having("hobby", h -> h.neq("Chess")))
                .query("having-size", () -> Person_.select(p ->
                                fields(p.hobby.as("hobby"), p.friends().size().as("f")))
                        .groupBy("hobby")
                        .having("f", f -> f.gte(2)))
                .query("having-relation", countBy("friend", p -> p.bestFriend(), f -> f.eq(entity("p2"))))
                .query("having-set", countBy("friend", p -> p.friends(), f -> f.eq(entity("p2"))))
                .query("having-literals", countBy("nick", p -> p.nickNames, n -> n.neq("Sem")))
                .query("having-type", countBy("kind", p -> p.rdfType(), k -> k.eq(field("Person"))))
                .query("having-class-relation", () -> Article_.select(
                                a -> fields(a.topics().as("topic"), Expr.count().as("n")))
                        .groupBy("topic")
                        .having("topic", t -> t.eq(field("Birds"))))
                .query("having-subject", () -> Person_.select(
                                p -> fields(p.as("person"), p.friends().size().as("n")))
                        .groupBy("person")
                        .having("person", p -> p.eq(entity("p1"))))
                .query("having-cast", countBy("level", p -> p.firstPet().as(Dog_.SHAPE).guardDogLevel, l -> l.gt(1)))
                .query("having-literal-or-node", () -> Notice_.select(
                                n -> fields(n.about().as("about"), Expr.count().as("n")))
                        .groupBy("about")
                        .having("about", a -> a.eq("x")))
                .query("having-two", () -> hobbies()
                        .groupBy("hobby")
                        .having("n", n -> n.gt(1))
                        .having("hobby", h -> h.eq("Chess")))
                .query("having-or", () -> hobbies().groupBy("hobby").having("n", n -> n.gt(10)
                        .or(n.eq(1))))
                .query("having-names", () -> hobbies().groupBy("hobby").having("n", n -> n.gt(1)
                        .and(n.gte(2))
                        .and(n.lt(9))
                        .and(n.lte(8))
                        .and(n.neq(5))
                        .and(n.eq(6))
                        .and(n.lt(7))
                        .and(n.lte(7))))
                .query("having-date", () -> Person_.select(p -> fields(
                                p.bestFriend().as("friend"), p.birthDate.max().as("last")))
                        .groupBy("friend")
                        .having("last", l -> l.gt(Instant.parse("2000-01-01T00:00:00Z"))))
                .query("order", () -> hobbies().groupBy("hobby").orderBy("n", Order.DESC))
                .query("order-list", () -> hobbies().groupBy("hobby").orderBy("n", "hobby"))
                .query("paging", () -> hobbies().groupBy("hobby").limit(10).offset(20))
                .query("where", () -> hobbies().where(p -> p.name.isDefined()).groupBy("hobby"))
                .query("graphs", () -> hobbies().groupBy("hobby").from("urn:graph:a"))
                .query(
                        "subjects",
                        () -> hobbies().forIds(entity("p1"), entity("p2")).groupBy("hobby"))
                .query("everything", () -> hobbies()
                        .where(p -> p.name.isDefined())
                        .minus(Employee_.SHAPE)
                        .from("urn:graph:a")
                        .groupBy("hobby")
                        .having("n", n -> n.gt(1))
                        .orderBy("n", Order.DESC)
                        .limit(10)
                        .offset(5))
                .query("everything-max", () -> Person_.select(p ->
                                fields(p.hobby.as("hobby"), p.birthDate.max().as("last")))
                        .where(p -> p.name.isDefined())
                        .groupBy("hobby")
                        .having("last", l -> l.lt(Instant.parse("2020-01-01T00:00:00Z")))
                        .orderBy("last")
                        .limit(10))
                .query("context", () -> Person_.select(
                                p -> fields(p.hobby.as("hobby"), Expr.count().as("n")))
                        .where(p -> p.bestFriend().eq(Context.named("user")))
                        .groupBy("hobby"))
                .query("missing-values", () -> Person_.select(p -> fields(
                                p.isRealPerson.as("real"),
                                Expr.count().as("n"),
                                p.birthDate.min().as("first"),
                                p.birthDate.max().as("last"),
                                p.hobby.countDistinct().as("hobbies"),
                                p.nickNames.size().as("nicks")))
                        .groupBy("real"))
                .query("two-paths", () -> Person_.select(p -> fields(
                                p.rdfType().as("kind"),
                                Expr.count().as("n"),
                                p.friends().size().as("friends"),
                                p.nickNames.size().as("nicks"),
                                p.hobby.countDistinct().as("hobbies"),
                                p.birthDate.max().as("last")))
                        .groupBy("kind"))
                .query("having-missing", () -> lastByReal()
                        .having("last", l -> l.gt(Instant.parse("1980-01-01T00:00:00Z"))))
                .query("having-missing-not", () -> lastByReal()
                        .having("last", l -> l.gt(Instant.parse("1987-01-01T00:00:00Z"))
                                .not()))
                .query("order-missing", () -> lastByReal().orderBy("last"))
                .query("order-missing-descending", () -> lastByReal().orderBy("last", Order.DESC));
    }

    private static void refusals(Cases cases) {
        cases.refused("no-keys", () -> hobbies().groupBy())
                .refused("unknown-key", () -> hobbies().groupBy("nope"))
                .refused("list-form", () -> Person_.select(p -> p.hobby).groupBy("hobby"))
                .refused(
                        "field-not-key",
                        hobbiesWith(p -> fields(p.name.as("name"), Expr.count().as("n"))))
                .refused("aggregate-key", () -> hobbies().groupBy("hobby", "n"))
                .refused("computed-key", countBy("len", p -> p.name.strlen()))
                .refused("subselect-field", hobbiesWith(p -> p.friends()
                        .select(f -> f.name.as("name"))
                        .as("f")))
                .refused("filtered-field", countBy("x", p -> p.friends().where(f -> f.name.eq("Moa")).name))
                .refused("mixed-aggregate", () -> Metric_.select(m -> fields(
                                m.count.as("c"),
                                m.score.max().plus(m.rating.abs()).as("x")))
                        .groupBy("c"))
                .doesNotCompile(
                        "after-for",
                        "One node has no groups: only a select of several can be grouped.",
                        "Person_.select(p -> p.hobby.as(\"hobby\")).forId(\"ex:p1\").groupBy(\"hobby\")",
                        "cannot find symbol")
                .doesNotCompile(
                        "after-one",
                        "One node has no groups: only a select of several can be grouped.",
                        "Person_.select(p -> p.hobby.as(\"hobby\")).one().groupBy(\"hobby\")",
                        "cannot find symbol")
                .refused("after-order", () -> hobbies().orderBy(p -> p.name).groupBy("hobby"))
                .refused("after-preload", () -> hobbies()
                        .preload("bestFriend", SelectCases.PERSON_CARD)
                        .groupBy("hobby"))
                .refused(
                        "aggregate-where",
                        () -> hobbies().where(p -> p.friends().size().gt(1)).groupBy("hobby"))
                .refused("order-unknown", () -> hobbies().groupBy("hobby").orderBy("nope"))
                .refused("having-unknown", () -> hobbies().groupBy("hobby").having("nope", n -> n.gt(1)))
                .doesNotCompile(
                        "having-not-a-condition",
                        "the condition is an expression, not a boolean",
                        "Person_.select(p -> p.hobby.as(\"hobby\")).groupBy(\"hobby\").having(\"hobby\", h -> true)",
                        "boolean cannot be converted to BooleanExpression");
    }
}
