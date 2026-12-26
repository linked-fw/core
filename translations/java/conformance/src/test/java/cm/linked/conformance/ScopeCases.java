package cm.linked.conformance;

import static cm.linked.query.Linked.fields;

import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.Condition;
import cm.linked.query.Exclusion;
import cm.linked.query.Query;
import cm.linked.query.Select;
import cm.linked.query.Selection;
import java.util.function.Function;
import java.util.function.Supplier;

/** Paths of the nodes around a callback, and {@code match}, which needs them. */
final class ScopeCases {

    private ScopeCases() {}

    private static Select<Person, Person_.Node> names() {
        return Person_.select(p -> p.name);
    }

    private static Supplier<? extends Query<?>> people(Function<Person_.Node, Condition> condition) {
        return () -> names().where(condition);
    }

    private static Supplier<? extends Query<?>> of(Function<Person_.Node, Selection> selection) {
        return () -> Person_.select(selection);
    }

    private static Supplier<? extends Query<?>> without(Function<Person_.Node, Exclusion> excluded) {
        return () -> names().minus(excluded);
    }

    static void define(Cases cases) {
        outer(cases.feature("where.outer"));
        match(cases.feature("select.match"));
        matching(cases.feature("where.match"));
    }

    private static void outer(Cases cases) {
        cases.query("node", people(p -> p.friends().some(f -> f.bestFriend().eq(p))))
                .query("node-is-member", people(p -> p.friends().some(f -> f.eq(p))))
                .query("node-on-the-left", people(p -> p.friends().some(f -> p.eq(f))))
                .query("left", people(p -> p.friends().some(f -> p.name.eq(f.name))))
                .query("one-of", people(p -> p.friends().some(f -> f.oneOf(p, p.bestFriend()))))
                .query("not-equals", people(p -> p.friends().some(f -> f.name.neq(p.name))))
                .query("operators", people(p -> p.friends()
                        .some(f -> f.birthDate.lt(p.birthDate).and(f.name.neq(p.name)))))
                .query("quantifier", people(p -> p.friends()
                        .some(f -> p.friends().some(g -> g.name.eq(f.hobby)))))
                .query("two-out", people(p -> p.friends()
                        .some(f -> f.friends().some(g -> g.name.eq(p.name).and(g.hobby.eq(f.hobby))))))
                .query("size", people(p -> p.friends()
                        .some(f -> f.friends().size().gt(p.friends().size()))))
                .query("size-left", people(p -> p.friends()
                        .some(f -> p.friends().size().gt(1))))
                .query("computed", people(p -> p.friends()
                        .some(f -> f.name.strlen().gt(p.name.strlen()))))
                .query("boolean", people(p -> p.friends().some(f -> p.isRealPerson.and(f.name.eq("Moa")))))
                .query("cast", people(p -> p.friends()
                        .some(f -> f.name.strlen().gt(p.pets().as(Dog_.SHAPE).guardDogLevel))))
                .query("every", people(p -> p.friends().every(f -> f.hobby.eq(p.hobby))))
                .query(
                        "filtered",
                        people(p -> p.friends().where(f -> f.hobby.eq(p.hobby)).some(f -> f.name.neq(p.name))))
                .query("implicit-some", people(p -> p.friends().eq(p.bestFriend())))
                .query("minus", without(p -> p.friends().some(f -> f.name.eq(p.name))))
                .query("sort-filter", () -> names().orderBy(p -> p.friends().where(f -> f.hobby.eq(p.hobby)).name))
                .query("count", () -> names().where(p -> p.friends().some(f -> f.name.eq(p.name)))
                        .count())
                .query("update", () -> Person_.update(d -> d.hobby("Go"))
                        .where(p -> p.friends().some(f -> f.name.eq(p.name))))
                .query("delete", () -> Person_.deleteWhere(p -> p.friends().some(f -> f.name.eq(p.name))))
                .refused("other-query", () -> {
                    Person_.Node[] other = new Person_.Node[1];
                    names().where(p -> {
                                other[0] = p;
                                return p.name.eq("Moa");
                            })
                            .toJson();
                    return names().where(p -> p.friends().some(f -> f.name.eq(other[0].name)));
                });
    }

    private static void match(Cases cases) {
        cases.query("subselect", of(p -> Article_.match(a -> a.author().eq(p))
                        .select(a -> a.title)
                        .as("articles")))
                .query(
                        "unnamed",
                        of(p -> fields(
                                p.name, Article_.match(a -> a.author().eq(p)).select(a -> a.title))))
                .query("property", of(p -> Article_.match(a -> a.author().eq(p)).title))
                .query("nodes", of(p -> Article_.match(a -> a.author().eq(p)).as("articles")))
                .query("all", of(p -> Article_.match().select(a -> a.title).as("articles")))
                .query(
                        "size",
                        of(p -> Article_.match(a -> a.author().eq(p)).size().as("n")))
                .query("size-all", of(p -> Article_.match().size().as("n")))
                .query("paging", of(p -> Article_.match(a -> a.author().eq(p))
                        .select(a -> a.title)
                        .orderBy(a -> a.title)
                        .limit(2)
                        .as("articles")))
                .query("nested", of(p -> p.friends()
                        .select(f -> Article_.match(a -> a.author().eq(f).and(a.title.eq(p.name)))
                                .select(a -> a.title)
                                .as("articles"))))
                .query("sort", () -> names().orderBy(
                                p -> Article_.match(a -> a.author().eq(p)).title))
                .doesNotCompile(
                        "outside",
                        "a set of nodes is no query",
                        "Article_.match(a -> a.title.eq(\"Dikes\")).toJson()",
                        "cannot find symbol");
    }

    private static void matching(Cases cases) {
        cases.query("some", people(p -> Article_.match(a -> a.author().eq(p)).some()))
                .query(
                        "some-condition",
                        people(p -> Article_.match(a -> a.author().eq(p)).some(a -> a.title.eq("Dikes"))))
                .query("none", people(p -> Article_.match(a -> a.author().eq(p)).none()))
                .query("every", people(p -> Article_.match(a -> a.author().eq(p))
                        .every(a -> a.title.eq("Dikes"))))
                .query("every-node", people(p -> Article_.match().some(a -> a.title.eq(p.name))))
                .query("size", people(p -> Article_.match().size().gt(1)))
                .refused(
                        "filtered-size",
                        people(p -> Article_.match(a -> a.author().eq(p)).size().gt(1)))
                .query("then-relation", people(p -> Article_.match(
                                a -> a.author().eq(p))
                        .author()
                        .friends()
                        .some(f -> f.name.eq("Moa"))))
                .query("cast-relation", people(p -> Article_.match(
                                a -> a.author().eq(p))
                        .topics()
                        .as(Topic_.SHAPE)
                        .some(t -> t.name.eq("Birds"))))
                .query("nested", people(p -> p.friends()
                        .some(f -> Article_.match(a -> a.author().eq(f).and(a.title.eq(p.name)))
                                .some())))
                .query("minus", without(p -> Article_.match(a -> a.author().eq(p))
                        .some()))
                .query(
                        "delete",
                        () -> Person_.deleteWhere(
                                p -> Article_.match(a -> a.author().eq(p)).none()));
    }
}
