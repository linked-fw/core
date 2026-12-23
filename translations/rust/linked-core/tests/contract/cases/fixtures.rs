use linked_core::{expr, fields, prelude::*, Context, Select, Update};

use super::{day, entity};
use crate::shapes::*;
use crate::suite::Feature;

fn names() -> Select<Person> {
    Person::select(|p| p.name())
}

fn named() -> Select<Person> {
    Person::select(|p| p.name().named("name"))
}

fn p1(change: Update<Person>) -> Update<Person> {
    change.for_node(entity("p1"))
}

fn user() -> Context<Person> {
    Person::context("user").with_value(entity("p3"))
}

pub fn queries(t: &mut Feature) {
    paths(t);
    filters(t);
    conditions(t);
    sub_selects(t);
    sorting_and_minus(t);
    mutations(t);
    updates(t);
    preloads(t);
    computed(t);
}

fn paths(t: &mut Feature) {
    t.case("select-name", names());
    t.case("select-friends", Person::select(|p| p.friends()));
    t.case("select-birth-date", Person::select(|p| p.birth_date()));
    t.case("select-is-real-person", Person::select(|p| p.is_real_person()));
    t.case("select-by-id", names().for_node(entity("p1")));
    t.case("select-by-id-reference", names().for_node(entity("p1")));
    t.case("select-non-existing", names().for_node(iri("https://does.not/exist")));
    t.case("select-undefined-only", Person::select(|p| (p.hobby(), p.best_friend())).for_node(entity("p3")));
    t.case("select-friends-name", Person::select(|p| p.friends().name()));
    t.case("select-nested-friends-name", Person::select(|p| p.friends().friends().name()));
    t.case("select-multiple-paths", Person::select(|p| (p.name(), p.friends(), p.best_friend().name())));
    t.case("select-best-friend-name", Person::select(|p| p.best_friend().name()));
    t.case("select-best-friend-only", Person::select(|p| p.best_friend()));
    t.case("select-deep-nested", Person::select(|p| p.friends().best_friend().best_friend().name()));
    t.case("select-all-properties", Person::select_all());
    t.case("select-all", Person::query());
    t.case("select-all-employee-properties", Employee::select_all());
    t.case("nested-object-property", Person::select(|p| p.friends().best_friend()));
    t.case("nested-object-property-single", Person::select(|p| p.friends().best_friend()));
    t.case("select-non-existing-multiple", Person::select(|p| (p.best_friend(), p.friends())));
    t.case("select-shape-set-as", Person::select(|p| p.pets().cast::<Dog>().guard_dog_level()));
    t.case("select-shape-as", Person::select(|p| p.first_pet().cast::<Dog>().guard_dog_level()));
    t.case("select-one", names().filter(|p| p.eq(entity("p1"))).one());
    t.case(
        "select-duplicate-paths",
        Person::select(|p| {
            let friend = p.best_friend();
            (friend.name(), friend.hobby(), friend.is_real_person())
        }),
    );
}

fn filters(t: &mut Feature) {
    t.case("where-friends-name-equals", Person::select(|p| p.friends().filter(|f| f.name().eq("Moa"))));
    t.case(
        "where-friends-name-equals-chained",
        Person::select(|p| p.friends().filter(|f| f.name().eq("Moa")).name()),
    );
    t.case("where-hobby-equals", Person::select(|p| p.hobby().filter(|h| h.eq("Jogging"))));
    t.case(
        "where-and",
        Person::select(|p| p.friends().filter(|f| f.name().eq("Moa") & f.hobby().eq("Jogging"))),
    );
    t.case(
        "where-or",
        Person::select(|p| p.friends().filter(|f| f.name().eq("Jinx") | f.hobby().eq("Jogging"))),
    );
    t.case(
        "where-and-or-and",
        Person::select(|p| {
            p.friends().filter(|f| (f.name().eq("Jinx") | f.hobby().eq("Jogging")) & f.name().eq("Moa"))
        }),
    );
    t.case(
        "where-and-or-and-nested",
        Person::select(|p| {
            p.friends().filter(|f| f.name().eq("Jinx") | f.hobby().eq("Jogging") & f.name().eq("Moa"))
        }),
    );
}

fn conditions(t: &mut Feature) {
    let all = Person::query;
    t.case("where-best-friend-equals", all().filter(|p| p.best_friend().eq(entity("p3"))));
    t.case("select-where-name-semmy", all().filter(|p| p.name().eq("Semmy")));
    t.case("where-some-implicit", all().filter(|p| p.friends().name().eq("Moa")));
    t.case("where-some-explicit", all().filter(|p| p.friends().any(|f| f.name().eq("Moa"))));
    t.case("where-every", all().filter(|p| p.friends().all(|f| f.name().eq("Moa") | f.name().eq("Jinx"))));
    t.case("where-none", names().filter(|p| p.friends().none(|f| f.hobby().eq("Chess"))));
    t.case("where-some-not", names().filter(|p| !p.friends().any(|f| f.hobby().eq("Chess"))));
    t.case("where-equals-not", names().filter(|p| !p.name().eq("Alice")));
    t.case(
        "where-none-and-equals",
        names().filter(|p| p.friends().none(|f| f.hobby().eq("Chess")) & p.name().eq("Bob")),
    );
    t.case("where-neq", names().filter(|p| p.name().ne("Alice")));
    t.case("where-hobby-one-of", names().filter(|p| p.hobby().is_in(["Chess", "Go"])));
    t.case("where-hobby-not-one-of", names().filter(|p| p.hobby().not_in(["Golf"])));
    t.case(
        "where-best-friend-one-of",
        names().filter(|p| p.best_friend().is_in([entity("p1"), entity("p2")])),
    );
    t.case("where-expr-default-to", all().filter(|p| p.hobby().default_to("none").eq("none")));
    t.case(
        "where-expr-if-then",
        all().filter(|p| expr::if_then(p.name().eq("Quinn"), "quinn", p.hobby().str()).eq("quinn")),
    );
    t.case("where-expr-not", names().filter(|p| !(p.name().eq("Alice") & p.hobby().eq("Chess"))));
    t.case(
        "where-sequences",
        all().filter(|p| p.friends().any(|f| f.name().eq("Jinx")) & p.name().eq("Semmy")),
    );
    t.case("outer-where", Person::select(|p| p.friends()).filter(|p| p.name().eq("Semmy")));
    t.case("where-with-context", names().filter(|p| p.best_friend().eq(user())));
    t.case("where-with-context-path", names().filter(|p| p.friends().any(|f| f.name().eq(user().name()))));
    t.case("count-equals", all().filter(|p| p.friends().count().eq(2)));
    t.case("outer-where-limit", names().filter(|p| p.name().eq("Semmy") | p.name().eq("Moa")).limit(1));
    t.case(
        "outer-where-different-props-or",
        Person::select(|p| (p.name(), p.hobby())).filter(|p| p.name().eq("Jinx") | p.hobby().eq("Jogging")),
    );
    t.case("where-root-is-iri", names().filter(|p| p.is_iri()));
}

fn sub_selects(t: &mut Feature) {
    t.case("count-friends", Person::select(|p| p.friends().count()));
    t.case("count-nested-friends", Person::select(|p| p.friends().friends().count()));
    t.case(
        "count-label",
        Person::select(|p| p.friends().select(|f| f.friends().count().named("numFriends"))),
    );
    t.case("sub-select-single-prop", Person::select(|p| p.best_friend().select(|f| f.name().named("name"))));
    let card = || Person::select(|p| p.friends().select(|f| fields! { name: f.name(), hobby: f.hobby() }));
    t.case("sub-select-plural-custom", card());
    t.case(
        "double-nested-sub-select",
        Person::select(|p| p.friends().select(|f| f.best_friend().select(|b| b.name().named("name")))),
    );
    t.case("sub-select-all-properties", Person::select(|p| p.friends().select_all()));
    t.case("sub-select-all-properties-single", Person::select(|p| p.best_friend().select_all()));
    t.case("sub-select-all-plural", Person::select(|p| p.friends().select_all()));
    t.case("sub-select-all-singular", Person::select(|p| p.best_friend().select_all()));
    t.case(
        "sub-select-all-primitives",
        Person::select(|p| p.best_friend().select(|f| (f.name(), f.birth_date(), f.is_real_person()))),
    );
    t.case(
        "custom-result-equals-boolean",
        Person::select(|p| p.best_friend().eq(entity("p3")).named("isBestFriend")),
    );
    t.case("custom-result-num-friends", Person::select(|p| p.friends().count().named("numFriends")));
    t.case("sub-select-array", Person::select(|p| p.friends().select(|f| (f.name(), f.hobby()))));
    t.case(
        "nested-queries2",
        Person::select(|p| {
            p.friends().select(|f| (f.first_pet(), f.best_friend().select(|b| b.name().named("name"))))
        }),
    );
    t.case(
        "plural-filtered-nested-sub-select",
        Person::select(|p| {
            p.plural_test_prop()
                .filter(|q| q.name().eq("Moa"))
                .select(|q| (q.name(), q.friends().select(|f| (f.name(), f.hobby()))))
        }),
    );
    t.case(
        "nested-filtered-sub-selects",
        Person::select(|p| {
            p.plural_test_prop().filter(|q| q.name().eq("Moa")).select(|q| {
                let jinxes = q.friends().filter(|f| f.name().eq("Jinx"));
                (q.name(), jinxes.select(|f| (f.name(), f.hobby())))
            })
        }),
    );
    t.case(
        "triple-nested-sub-select",
        Person::select(|p| {
            p.friends().select(|f| {
                f.best_friend()
                    .select(|b| b.friends().select(|g| fields! { name: g.name(), hobby: g.hobby() }))
            })
        }),
    );
    t.case(
        "double-nested-singular-plural",
        Person::select(|p| {
            p.best_friend().select(|b| b.friends().select(|f| fields! { name: f.name(), hobby: f.hobby() }))
        }),
    );
    t.case(
        "double-nested-plural-singular",
        Person::select(|p| {
            p.friends().select(|f| {
                f.best_friend().select(|b| fields! { name: b.name(), isReal: b.is_real_person() })
            })
        }),
    );
    t.case(
        "sub-select-array-of-paths",
        Person::select(|p| p.friends().select(|f| (f.name(), f.hobby(), f.birth_date()))),
    );
    t.case(
        "sub-select-singular-array-paths",
        Person::select(|p| p.best_friend().select(|b| (b.name(), b.hobby(), b.is_real_person()))),
    );
    t.case(
        "sub-select-with-count",
        Person::select(|p| {
            p.friends().select(|f| fields! { name: f.name(), numFriends: f.friends().count() })
        }),
    );
    t.case(
        "mixed-path-and-sub-select",
        Person::select(|p| (p.name(), p.friends().select(|f| fields! { name: f.name(), hobby: f.hobby() }))),
    );
    t.case(
        "multiple-sub-selects-in-array",
        Person::select(|p| {
            (
                p.friends().select(|f| f.name().named("name")),
                p.best_friend().select(|b| b.hobby().named("hobby")),
            )
        }),
    );
    t.case("sub-select-with-one", card().filter(|p| p.eq(entity("p1"))).one());
    t.case(
        "employee-sub-select",
        Employee::select(|e| e.best_friend().select(|b| fields! { name: b.name(), dept: b.department() })),
    );
}

fn sorting_and_minus(t: &mut Feature) {
    t.case("sort-by-asc", names().order_by(|p| p.name()));
    t.case("sort-by-desc", names().order_by_desc(|p| p.name()));
    t.case("minus-shape", names().minus_shape::<Employee>());
    t.case("minus-root-is-blank", names().minus(|p| p.is_blank()));
    t.case("minus-condition", names().minus(|p| p.hobby().eq("Chess")));
    t.case("minus-chained", names().minus_shape::<Employee>().minus(|p| p.hobby().eq("Chess")));
    t.case("minus-multi-property", names().minus(|p| (p.hobby(), p.nick_names())));
    t.case("minus-nested-path", names().minus(|p| p.best_friend().name()));
    t.case("minus-mixed", names().minus(|p| (p.hobby(), p.best_friend().name())));
    t.case("minus-single-property", names().minus(|p| p.hobby()));
}

fn mutations(t: &mut Feature) {
    t.case("create-simple", Person::create(|p| (p.name().set("Test Create"), p.hobby().set("Chess"))));
    t.case(
        "create-with-friends",
        Person::create(|p| {
            let new = Person::node(|f| f.name().set("New Friend"));
            (p.name().set("Test Create"), p.friends().set((entity("p2"), new)))
        }),
    );
    t.case(
        "create-with-fixed-id",
        Person::create(|p| (p.name().set("Fixed"), p.best_friend().set(entity("fixed-id-2"))))
            .with_id(entity("fixed-id")),
    );
    t.case("delete-single", Person::delete(entity("to-delete")));
    t.case("delete-single-ref", Person::delete(entity("to-delete")));
    let two = || [entity("to-delete-1"), entity("to-delete-2")];
    t.case("delete-multiple", Person::delete(two()));
    t.case("delete-multiple-full", Person::delete(two()));
    t.case("delete-all", Person::delete_all());
    t.case("delete-all-builder", Person::delete_all());
    t.case("delete-where", Person::delete_where(|p| p.hobby().eq("Chess")));
    t.case("delete-where-builder", Person::delete_where(|p| p.hobby().eq("Chess")));
}

fn updates(t: &mut Feature) {
    let chess = || Person::update(|p| p.hobby().set("Chess"));
    let archived = || Person::update(|p| p.hobby().set("Archived"));
    t.case("update-simple", p1(chess()));
    t.case("update-overwrite-set", p1(Person::update(|p| p.friends().set([entity("p2")]))));
    t.case("update-unset-single-undefined", p1(Person::update(|p| p.hobby().unset())));
    t.case("update-unset-single-null", p1(Person::update(|p| p.hobby().unset())));
    let bestie = || Person::node(|f| f.name().set("Bestie"));
    t.case("update-overwrite-nested", p1(Person::update(|p| p.best_friend().set(bestie()))));
    t.case("update-pass-id-references", p1(Person::update(|p| p.best_friend().set(entity("p2")))));
    let swap = || Person::update(|p| (p.friends().add(entity("p2")), p.friends().remove(entity("p3"))));
    t.case("update-add-remove-multi", p1(swap()));
    t.case("update-add-remove-same", p1(swap()));
    t.case("update-remove-multi", p1(Person::update(|p| p.friends().remove([entity("p2")]))));
    t.case("update-unset-multi-undefined", p1(Person::update(|p| p.friends().unset())));
    t.case(
        "update-nested-with-predefined-id",
        p1(Person::update(|p| p.best_friend().set(bestie().with_id(entity("p3-best-friend"))))),
    );
    t.case("update-birth-date", p1(Person::update(|p| p.birth_date().set(day("2020-01-01")))));
    t.case("update-for-all", chess().for_all());
    t.case("update-where", archived().filter(|p| p.hobby().eq("Chess")));
    t.case(
        "update-expr-callback",
        Dog::update(|d| d.guard_dog_level().set(d.guard_dog_level() + 1)).for_node(entity("d1")),
    );
    t.case("update-expr-now", p1(Person::update(|p| p.birth_date().set(expr::now()))));
    t.case(
        "update-expr-traversal",
        p1(Person::update(|p| p.hobby().set(p.best_friend().name().to_uppercase()))),
    );
    t.case(
        "update-expr-shared-traversal",
        p1(Person::update(|p| {
            let friend = p.best_friend();
            (p.name().set(friend.name().to_uppercase()), p.hobby().set(friend.hobby().to_lowercase()))
        })),
    );
    t.case("where-expr-update-builder", archived().filter(|p| p.name().len().gt(3)));
    t.case("where-expr-delete-builder", Person::delete_where(|p| p.name().len().gt(3)));
}

fn preloads(t: &mut Feature) {
    let card = named();
    t.case("preload-best-friend", Person::select(|p| p.best_friend().preload(&card)));
    let fields = Person::fields(|p| p.name());
    t.case("preload-best-friend-with-field-set", Person::select(|p| p.best_friend().preload(&fields)));
    t.case("query-builder-preload", names().preload(|p| p.best_friend(), &card));
}

fn computed(t: &mut Feature) {
    t.case("expr-strlen", Person::select(|p| p.name().len()));
    t.case("expr-custom-key", Person::select(|p| p.name().len().named("nameLen")));
    t.case("expr-nested-path", Person::select(|p| p.best_friend().name().to_uppercase()));
    t.case("expr-multiple", Person::select(|p| (p.name(), p.name().len())));
    t.case("where-expr-strlen", named().filter(|p| p.name().len().gt(5)));
    t.case("where-expr-arithmetic", named().filter(|p| (p.name().len() + 10).lt(100)));
    t.case("where-expr-and-chain", named().filter(|p| p.name().len().gt(5) & p.name().len().lt(20)));
    t.case("where-expr-mixed", named().filter(|p| p.name().eq("Bob") & p.name().len().gt(3)));
    t.case("where-expr-nested-path", named().filter(|p| p.best_friend().name().len().gt(3)));
    t.case(
        "where-expr-with-projection",
        Person::select(|p| fields! { name: p.name(), nameLen: p.name().len() })
            .filter(|p| p.name().len().gt(2)),
    );
}

pub fn counts(t: &mut Feature) {
    let semmy = |query: Select<Person>| query.filter(|p| p.name().eq("Semmy"));
    t.case("count-all", Person::count());
    t.case("count-where", semmy(Person::query()).count());
    t.case("count-by-id", Person::query().for_node(entity("p1")).count());
    t.case("count-minus", Person::query().minus_shape::<Employee>().count());
    t.case(
        "count-normalised",
        semmy(Person::select(|p| (p.name(), p.friends().name())).order_by(|p| p.name())).count(),
    );
    t.case("count-paginated", semmy(Person::select(|p| p.friends().name())).offset(10).limit(50).count());
    t.case("count-by-subjects", Person::query().for_nodes([entity("p1"), entity("p2")]).count());
    t.case("count-by-context-subject", Person::query().for_node(user()).count());
    t.case("count-multi-valued-where", Person::query().filter(|p| p.nick_names().eq("Sem")).count());
}

pub fn asks(t: &mut Feature) {
    t.case("exists-by-id", Person::exists(entity("p1")));
    t.case("exists-where", Person::query().filter(|p| p.name().eq("Semmy")).exists());
    t.case(
        "exists-normalised",
        Person::select(|p| (p.name(), p.friends().name()))
            .order_by(|p| p.name())
            .for_node(entity("p1"))
            .exists(),
    );
    t.case(
        "exists-paginated",
        Person::select(|p| p.friends().name()).for_node(entity("p1")).offset(10).limit(50).exists(),
    );
}
