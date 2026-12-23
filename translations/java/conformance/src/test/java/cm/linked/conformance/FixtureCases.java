package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.query.Linked.fields;
import static cm.linked.query.Linked.ifThenElse;
import static cm.linked.query.Linked.not;
import static cm.linked.query.Linked.now;
import static cm.linked.query.Linked.val;

import cm.linked.Ref;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.Condition;
import cm.linked.query.Context;
import cm.linked.query.Exclusion;
import cm.linked.query.FieldSet;
import cm.linked.query.Fragment;
import cm.linked.query.Order;
import cm.linked.query.Query;
import cm.linked.query.Select;
import cm.linked.query.Selection;
import cm.linked.query.UpdateTarget;
import java.time.Instant;
import java.util.function.Function;
import java.util.function.Supplier;

/** The {@code fixtures.*} features: queries that stores are tested with. */
final class FixtureCases {

    private static final Context P3 = Context.named("user").withValue(entity("p3"));

    private FixtureCases() {}

    private static Supplier<Query> people(Function<Person_.Node, Selection> selection) {
        return () -> Person_.select(selection);
    }

    private static Supplier<Query> where(Function<Person_.Node, Condition> condition) {
        return () -> Person_.select().where(condition);
    }

    private static Supplier<Query> namesWhere(Function<Person_.Node, Condition> condition) {
        return () -> names().where(condition);
    }

    private static Supplier<Query> namesWithout(Function<Person_.Node, Exclusion> excluded) {
        return () -> names().minus(excluded);
    }

    private static Supplier<Query> update(Function<Person_.Data, Person_.Data> changes) {
        return () -> Person_.update(changes).forId(entity("p1"));
    }

    private static Select<Person_.Node> names() {
        return Person_.select(p -> p.name);
    }

    private static Select<Person_.Node> named() {
        return Person_.select(p -> p.name.as("name"));
    }

    private static UpdateTarget<Person_.Node> archived() {
        return Person_.update(p -> p.hobby("Archived"));
    }

    static void define(Cases cases) {
        cases.feature("fixtures.queries");
        fieldsAndPaths(cases);
        conditions(cases);
        results(cases);
        subselects(cases);
        filteredSubselects(cases);
        changes(cases);
        preloads(cases);
        exclusions(cases);
        bulk(cases);
        computed(cases);
        counts(cases.feature("fixtures.counts"));
        asks(cases.feature("fixtures.asks"));
    }

    private static void fieldsAndPaths(Cases cases) {
        cases.query("select-name", people(p -> p.name))
                .query("select-friends", people(p -> p.friends()))
                .query("select-birth-date", people(p -> p.birthDate))
                .query("select-is-real-person", people(p -> p.isRealPerson))
                .query("select-by-id", () -> names().forId(entity("p1")))
                .query("select-by-id-reference", () -> names().forId(entity("p1")))
                .query("select-non-existing", () -> names().forId(Ref.of("https://does.not/exist")))
                .query(
                        "select-undefined-only",
                        () -> Person_.select(p -> fields(p.hobby, p.bestFriend())).forId(entity("p3")))
                .query("select-friends-name", people(p -> p.friends().name))
                .query("select-nested-friends-name", people(p -> p.friends().friends().name))
                .query("select-multiple-paths", people(p -> fields(p.name, p.friends(), p.bestFriend().name)))
                .query("select-best-friend-name", people(p -> p.bestFriend().name))
                .query("select-best-friend-only", people(p -> p.bestFriend()))
                .query("select-deep-nested", people(p -> p.friends().bestFriend().bestFriend().name))
                .query("select-all-properties", () -> Person_.selectAll())
                .query("select-all", () -> Person_.select())
                .query("nested-object-property", people(p -> p.friends().bestFriend()))
                .query("nested-object-property-single", people(p -> p.friends().bestFriend()))
                .query("select-shape-set-as", people(p -> p.pets().as(Dog_.SHAPE).guardDogLevel))
                .query("select-non-existing-multiple", people(p -> fields(p.bestFriend(), p.friends())))
                .query("select-shape-as", people(p -> p.firstPet().as(Dog_.SHAPE).guardDogLevel))
                .query("select-one", () -> names().where(p -> p.eq(entity("p1"))).one())
                .query(
                        "select-duplicate-paths",
                        people(p -> fields(
                                p.bestFriend().name, p.bestFriend().hobby, p.bestFriend().isRealPerson)))
                .query("sort-by-asc", () -> names().orderBy(p -> p.name))
                .query("sort-by-desc", () -> names().orderBy(p -> p.name, Order.DESC))
                .query("select-all-employee-properties", () -> Employee_.selectAll());
    }

    private static void conditions(Cases cases) {
        cases.query("where-friends-name-equals", people(p -> p.friends().filter(f -> f.name.eq("Moa"))))
                .query(
                        "where-friends-name-equals-chained",
                        people(p -> p.friends().filter(f -> f.name.eq("Moa")).name))
                .query("where-best-friend-equals", where(p -> p.bestFriend().eq(entity("p3"))))
                .query("where-hobby-equals", people(p -> p.hobby.filter(h -> h.eq("Jogging"))))
                .query(
                        "where-and",
                        people(p -> p.friends().filter(f -> f.name.eq("Moa").and(f.hobby.eq("Jogging")))))
                .query(
                        "where-or",
                        people(p -> p.friends().filter(f -> f.name.eq("Jinx").or(f.hobby.eq("Jogging")))))
                .query("select-where-name-semmy", where(p -> p.name.eq("Semmy")))
                .query(
                        "where-and-or-and",
                        people(p -> p.friends()
                                .filter(f -> f.name.eq("Jinx").or(f.hobby.eq("Jogging")).and(f.name.eq("Moa")))))
                .query(
                        "where-and-or-and-nested",
                        people(p -> p.friends()
                                .filter(f -> f.name.eq("Jinx").or(f.hobby.eq("Jogging").and(f.name.eq("Moa"))))))
                .query("where-some-implicit", where(p -> p.friends().name.has("Moa")))
                .query("where-some-explicit", where(p -> p.friends().any(f -> f.name.eq("Moa"))))
                .query("where-every", where(p -> p.friends().all(f -> f.name.eq("Moa").or(f.name.eq("Jinx")))))
                .query("where-none", namesWhere(p -> p.friends().none(f -> f.hobby.eq("Chess"))))
                .query("where-some-not", namesWhere(p -> p.friends().any(f -> f.hobby.eq("Chess")).not()))
                .query("where-equals-not", namesWhere(p -> p.name.eq("Alice").not()))
                .query(
                        "where-none-and-equals",
                        namesWhere(p -> p.friends().none(f -> f.hobby.eq("Chess")).and(p.name.eq("Bob"))))
                .query("where-neq", namesWhere(p -> p.name.ne("Alice")))
                .query("where-hobby-one-of", namesWhere(p -> p.hobby.in("Chess", "Go")))
                .query("where-hobby-not-one-of", namesWhere(p -> p.hobby.notIn("Golf")))
                .query(
                        "where-best-friend-one-of",
                        namesWhere(p -> p.bestFriend().in(entity("p1"), entity("p2"))))
                .query("where-expr-default-to", where(p -> p.hobby.coalesce("none").eq("none")))
                .query(
                        "where-expr-if-then",
                        where(p -> ifThenElse(p.name.eq("Quinn"), val("quinn"), p.hobby.str())
                                .eq("quinn")))
                .query("where-expr-not", namesWhere(p -> not(p.name.eq("Alice").and(p.hobby.eq("Chess")))))
                .query(
                        "where-sequences",
                        where(p -> p.friends().any(f -> f.name.eq("Jinx")).and(p.name.eq("Semmy"))))
                .query(
                        "outer-where",
                        () -> Person_.select(p -> p.friends()).where(p -> p.name.eq("Semmy")))
                .query("where-with-context", namesWhere(p -> p.bestFriend().eq(P3)))
                .query(
                        "where-with-context-path",
                        namesWhere(p -> p.friends().any(f -> f.name.eq(P3.as(Person_.SHAPE).name))))
                .query("count-equals", where(p -> p.friends().size().eq(2)))
                .query(
                        "outer-where-limit",
                        () -> names().where(p -> p.name.eq("Semmy").or(p.name.eq("Moa"))).limit(1))
                .query(
                        "outer-where-different-props-or",
                        () -> Person_.select(p -> fields(p.name, p.hobby))
                                .where(p -> p.name.eq("Jinx").or(p.hobby.eq("Jogging"))))
                .query("where-root-is-iri", namesWhere(p -> p.isIri()));
    }

    private static void results(Cases cases) {
        cases.query("count-friends", people(p -> p.friends().size()))
                .query("count-nested-friends", people(p -> p.friends().friends().size()))
                .query(
                        "count-label",
                        people(p -> p.friends().select(f -> f.friends().size().as("numFriends"))))
                .query(
                        "custom-result-equals-boolean",
                        people(p -> p.bestFriend().eq(entity("p3")).as("isBestFriend")))
                .query("custom-result-num-friends", people(p -> p.friends().size().as("numFriends")));
    }

    private static void subselects(Cases cases) {
        cases.query("sub-select-single-prop", people(p -> p.bestFriend().select(f -> f.name.as("name"))))
                .query(
                        "sub-select-plural-custom",
                        people(p -> p.friends().select(f -> fields(f.name.as("name"), f.hobby.as("hobby")))))
                .query(
                        "double-nested-sub-select",
                        people(p -> p.friends().select(f -> f.bestFriend().select(b -> b.name.as("name")))))
                .query("sub-select-all-properties", people(p -> p.friends().selectAll()))
                .query("sub-select-all-properties-single", people(p -> p.bestFriend().selectAll()))
                .query(
                        "sub-select-all-primitives",
                        people(p -> p.bestFriend().select(f -> fields(f.name, f.birthDate, f.isRealPerson))))
                .query("sub-select-array", people(p -> p.friends().select(f -> fields(f.name, f.hobby))))
                .query(
                        "nested-queries2",
                        people(p -> p.friends()
                                .select(f -> fields(
                                        f.firstPet(), f.bestFriend().select(b -> b.name.as("name"))))))
                .query(
                        "triple-nested-sub-select",
                        people(p -> p.friends()
                                .select(f -> f.bestFriend()
                                        .select(b -> b.friends()
                                                .select(g -> fields(g.name.as("name"), g.hobby.as("hobby")))))))
                .query(
                        "double-nested-singular-plural",
                        people(p -> p.bestFriend()
                                .select(b -> b.friends()
                                        .select(f -> fields(f.name.as("name"), f.hobby.as("hobby"))))))
                .query(
                        "double-nested-plural-singular",
                        people(p -> p.friends()
                                .select(f -> f.bestFriend()
                                        .select(b -> fields(b.name.as("name"), b.isRealPerson.as("isReal"))))))
                .query(
                        "sub-select-array-of-paths",
                        people(p -> p.friends().select(f -> fields(f.name, f.hobby, f.birthDate))))
                .query(
                        "sub-select-singular-array-paths",
                        people(p -> p.bestFriend().select(b -> fields(b.name, b.hobby, b.isRealPerson))))
                .query(
                        "sub-select-with-count",
                        people(p -> p.friends()
                                .select(f -> fields(f.name.as("name"), f.friends().size().as("numFriends")))))
                .query(
                        "mixed-path-and-sub-select",
                        people(p -> fields(
                                p.name, p.friends().select(f -> fields(f.name.as("name"), f.hobby.as("hobby"))))))
                .query(
                        "multiple-sub-selects-in-array",
                        people(p -> fields(
                                p.friends().select(f -> f.name.as("name")),
                                p.bestFriend().select(b -> b.hobby.as("hobby")))))
                .query(
                        "sub-select-with-one",
                        () -> Person_.select(p ->
                                        p.friends().select(f -> fields(f.name.as("name"), f.hobby.as("hobby"))))
                                .where(p -> p.eq(entity("p1")))
                                .one())
                .query("sub-select-all-plural", people(p -> p.friends().selectAll()))
                .query("sub-select-all-singular", people(p -> p.bestFriend().selectAll()))
                .query(
                        "employee-sub-select",
                        () -> Employee_.select(e -> e.bestFriend()
                                .select(b -> fields(b.name.as("name"), b.department.as("dept")))));
    }

    private static void filteredSubselects(Cases cases) {
        cases.query(
                        "plural-filtered-nested-sub-select",
                        people(p -> p.pluralTestProp()
                                .filter(q -> q.name.eq("Moa"))
                                .select(q -> fields(q.name, q.friends().select(f -> fields(f.name, f.hobby))))))
                .query(
                        "nested-filtered-sub-selects",
                        people(p -> p.pluralTestProp()
                                .filter(q -> q.name.eq("Moa"))
                                .select(q -> fields(
                                        q.name,
                                        q.friends()
                                                .filter(f -> f.name.eq("Jinx"))
                                                .select(f -> fields(f.name, f.hobby))))));
    }

    private static void changes(Cases cases) {
        cases.query("update-simple", update(p -> p.hobby("Chess")))
                .query("create-simple", () -> Person_.create(p -> p.name("Test Create").hobby("Chess")))
                .query(
                        "create-with-friends",
                        () -> Person_.create(p -> p.name("Test Create")
                                .friends(entity("p2"), Person_.data().name("New Friend"))))
                .query(
                        "create-with-fixed-id",
                        () -> Person_.create(p -> p.withId(entity("fixed-id"))
                                .name("Fixed")
                                .bestFriend(entity("fixed-id-2"))))
                .query("delete-single", () -> Person_.delete(entity("to-delete")))
                .query("delete-single-ref", () -> Person_.delete(entity("to-delete")))
                .query(
                        "delete-multiple",
                        () -> Person_.delete(entity("to-delete-1"), entity("to-delete-2")))
                .query(
                        "delete-multiple-full",
                        () -> Person_.delete(entity("to-delete-1"), entity("to-delete-2")))
                .query("update-overwrite-set", update(p -> p.friends(entity("p2"))))
                .query("update-unset-single-undefined", update(p -> p.unsetHobby()))
                .query("update-unset-single-null", update(p -> p.set("hobby", null)))
                .query("update-overwrite-nested", update(p -> p.bestFriend(b -> b.name("Bestie"))))
                .query("update-pass-id-references", update(p -> p.bestFriend(entity("p2"))))
                .query(
                        "update-add-remove-multi",
                        update(p -> p.addFriends(entity("p2")).removeFriends(entity("p3"))))
                .query("update-remove-multi", update(p -> p.removeFriends(entity("p2"))))
                .query(
                        "update-add-remove-same",
                        update(p -> p.addFriends(entity("p2")).removeFriends(entity("p3"))))
                .query("update-unset-multi-undefined", update(p -> p.unsetFriends()))
                .query(
                        "update-nested-with-predefined-id",
                        update(p -> p.bestFriend(b -> b.withId(entity("p3-best-friend")).name("Bestie"))))
                .query(
                        "update-birth-date",
                        update(p -> p.birthDate(Instant.parse("2020-01-01T00:00:00Z"))))
                .query(
                        "update-expr-callback",
                        () -> Dog_.update((d, dog) -> d.guardDogLevel(dog.guardDogLevel.plus(1)))
                                .forId(entity("d1")))
                .query("update-expr-now", update(p -> p.birthDate(now())))
                .query(
                        "update-expr-traversal",
                        () -> Person_.update((d, p) -> d.hobby(p.bestFriend().name.upper()))
                                .forId(entity("p1")))
                .query(
                        "update-expr-shared-traversal",
                        () -> Person_.update((d, p) -> d.name(p.bestFriend().name.upper())
                                        .hobby(p.bestFriend().hobby.lower()))
                                .forId(entity("p1")));
    }

    private static void preloads(Cases cases) {
        Fragment card = named();
        cases.query("preload-best-friend", people(p -> p.bestFriend().preload(card)))
                .query(
                        "preload-best-friend-with-field-set",
                        people(p -> p.bestFriend().preload(FieldSet.of(Person_.SHAPE, "name"))))
                .query("query-builder-preload", () -> names().preload("bestFriend", card));
    }

    private static void exclusions(Cases cases) {
        cases.query("minus-shape", () -> names().minus(Employee_.SHAPE))
                .query("minus-root-is-blank", namesWithout(p -> p.isBlank()))
                .query("minus-condition", namesWithout(p -> p.hobby.eq("Chess")))
                .query(
                        "minus-chained",
                        () -> names().minus(Employee_.SHAPE).minus(p -> p.hobby.eq("Chess")))
                .query("minus-multi-property", namesWithout(p -> fields(p.hobby, p.nickNames)))
                .query("minus-nested-path", namesWithout(p -> fields(p.bestFriend().name)))
                .query("minus-mixed", namesWithout(p -> fields(p.hobby, p.bestFriend().name)))
                .query("minus-single-property", namesWithout(p -> p.hobby));
    }

    private static void bulk(Cases cases) {
        cases.query("delete-all", () -> Person_.deleteAll())
                .query("delete-where", () -> Person_.deleteWhere(p -> p.hobby.eq("Chess")))
                .query("delete-all-builder", () -> Person_.SHAPE.deleteAll())
                .query("delete-where-builder", () -> Person_.SHAPE.deleteWhere(p -> p.hobby.eq("Chess")))
                .query("update-for-all", () -> Person_.update(p -> p.hobby("Chess")).forAll())
                .query("update-where", () -> archived().where(p -> p.hobby.eq("Chess")))
                .query("where-expr-update-builder", () -> archived().where(p -> p.name.length().gt(3)))
                .query("where-expr-delete-builder", () -> Person_.deleteWhere(p -> p.name.length().gt(3)));
    }

    private static void computed(Cases cases) {
        cases.query("expr-strlen", people(p -> p.name.length()))
                .query("expr-custom-key", people(p -> p.name.length().as("nameLen")))
                .query("expr-nested-path", people(p -> p.bestFriend().name.upper()))
                .query("expr-multiple", people(p -> fields(p.name, p.name.length())))
                .query("where-expr-strlen", () -> named().where(p -> p.name.length().gt(5)))
                .query(
                        "where-expr-arithmetic",
                        () -> named().where(p -> p.name.length().plus(10).lt(100)))
                .query(
                        "where-expr-and-chain",
                        () -> named().where(
                                p -> p.name.length().gt(5).and(p.name.length().lt(20))))
                .query(
                        "where-expr-mixed",
                        () -> named().where(p -> p.name.eq("Bob").and(p.name.length().gt(3))))
                .query(
                        "where-expr-nested-path",
                        () -> named().where(p -> p.bestFriend().name.length().gt(3)))
                .query(
                        "where-expr-with-projection",
                        () -> Person_.select(p ->
                                        fields(p.name.as("name"), p.name.length().as("nameLen")))
                                .where(p -> p.name.length().gt(2)));
    }

    private static void counts(Cases cases) {
        cases.query("count-all", () -> Person_.count())
                .query("count-where", () -> Person_.select().where(p -> p.name.eq("Semmy")).count())
                .query("count-by-id", () -> Person_.select().forId(entity("p1")).count())
                .query("count-minus", () -> Person_.select().minus(Employee_.SHAPE).count())
                .query(
                        "count-normalised",
                        () -> Person_.select(p -> fields(p.name, p.friends().name))
                                .orderBy(p -> p.name)
                                .where(p -> p.name.eq("Semmy"))
                                .count())
                .query(
                        "count-paginated",
                        () -> Person_.select(p -> p.friends().name)
                                .where(p -> p.name.eq("Semmy"))
                                .offset(10)
                                .limit(50)
                                .count())
                .query(
                        "count-by-subjects",
                        () -> Person_.select().forIds(entity("p1"), entity("p2")).count())
                .query("count-by-context-subject", () -> Person_.select().forId(P3).count())
                .query(
                        "count-multi-valued-where",
                        () -> Person_.select().where(p -> p.nickNames.has("Sem")).count());
    }

    private static void asks(Cases cases) {
        cases.query("exists-by-id", () -> Person_.exists(entity("p1")))
                .query("exists-where", () -> Person_.select().where(p -> p.name.eq("Semmy")).exists())
                .query(
                        "exists-normalised",
                        () -> Person_.select(p -> fields(p.name, p.friends().name))
                                .orderBy(p -> p.name)
                                .forId(entity("p1"))
                                .exists())
                .query(
                        "exists-paginated",
                        () -> Person_.select(p -> p.friends().name)
                                .forId(entity("p1"))
                                .offset(10)
                                .limit(50)
                                .exists());
    }
}
