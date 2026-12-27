use linked_core::ontologies::graphs;
use linked_core::{expr, fields, prelude::*, shared, Dynamic, Field, Many, Select};

use super::entity;
use crate::shapes::*;
use crate::suite::Feature;

pub fn select_fields(t: &mut Feature) {
    t.case("none", Person::query());
    t.case("literal", Person::select(|p| p.name()));
    t.case("literal-array", Person::select(|p| [p.name()]));
    t.case("literals", Person::select(|p| (p.hobby(), p.name(), p.birth_date(), p.is_real_person())));
    t.case("literal-set", Person::select(|p| p.nick_names()));
    t.case("relation", Person::select(|p| p.best_friend()));
    t.case("relation-set", Person::select(|p| p.friends()));
    t.case("nested", Person::select(|p| p.best_friend().name()));
    t.case("nested-set", Person::select(|p| p.friends().name()));
    t.case("deep", Person::select(|p| p.friends().best_friend().best_friend().name()));
    t.case(
        "mixed",
        Person::select(|p| (p.name(), p.friends(), p.best_friend().name(), p.friends().friends().name())),
    );
    t.case("same-relation", Person::select(|p| (p.best_friend().name(), p.best_friend().hobby())));
    t.case("duplicate", Person::select(|p| [p.name(), p.name()]));
    t.case("subject", Person::select(|p| (p.clone(), p.name())));
    t.case(
        "every-datatype",
        Metric::select(|m| (m.score(), m.rating(), m.views(), m.counted(), m.joined_on(), m.scores())),
    );
    t.case(
        "complex-paths",
        PathNode::select(|n| {
            (
                n.friend_name(),
                n.contact(),
                n.known_by_name(),
                n.report_names(),
                n.knows_chain_names(),
                n.maybe_known_names(),
            )
        }),
    );
    t.case(
        "path-forms",
        Route::select(|r| {
            (
                r.iri(),
                r.prefixed(),
                r.sequence(),
                r.alternative(),
                r.previous().iri(),
                r.zero_or_more(),
                r.negated().previous(),
                r.grouped(),
                r.bracketed(),
            )
        }),
    );
    t.case("list", Article::select(|a| (a.keywords(), a.contributors(), a.references())));
    t.case("list-nested", Article::select(|a| a.related().keywords()));
    t.case(
        "inherited",
        PressReleaseShape::select(|r| (r.title(), r.code(), r.contacts(), r.author().name())),
    );
    t.case("root-shape-properties", Person::select(|p| (p.label(), p.type_property())));
    t.case("empty-list", Person::select(|_| ()));
}

pub fn select_object(t: &mut Feature) {
    t.case("names", Person::select(|p| (p.name().named("title"), p.hobby().named("pastime"))));
    t.case("same-name", Person::select(|p| p.name().named("name")));
    t.case(
        "nested",
        Person::select(|p| fields! { friendName: p.best_friend().name(), names: p.friends().name() }),
    );
    t.case("relation", Person::select(|p| fields! { friend: p.best_friend(), all: p.friends() }));
    t.case("subject", Person::select(|p| fields! { person: p.clone(), name: p.name() }));
    t.case("key-order", Person::select(|p| fields! { z: p.name(), a: p.hobby(), m: p.birth_date() }));
    t.case(
        "unusual-keys",
        Person::select(|p| {
            (
                p.name().named("first name"),
                p.hobby().named("größe"),
                p.birth_date().named("a.b"),
                p.is_real_person().named("\"q\""),
            )
        }),
    );
}

pub fn select_subselect(t: &mut Feature) {
    t.case("one", Person::select(|p| p.friends().select(|f| f.name())));
    t.case("list", Person::select(|p| p.friends().select(|f| (f.name(), f.hobby()))));
    t.case("single-valued", Person::select(|p| p.best_friend().select(|f| (f.name(), f.hobby()))));
    t.case(
        "object",
        Person::select(|p| p.friends().select(|f| fields! { name: f.name(), pastime: f.hobby() })),
    );
    t.case("named", Person::select(|p| p.friends().select(|f| f.name().named("name")).named("circle")));
    t.case(
        "nested",
        Person::select(|p| {
            p.friends().select(|f| {
                f.best_friend()
                    .select(|b| b.friends().select(|x| fields! { name: x.name(), hobby: x.hobby() }))
            })
        }),
    );
    t.case(
        "siblings",
        Person::select(|p| {
            (p.name(), p.friends().select(|f| f.name().named("name")), p.best_friend().select(|f| f.hobby()))
        }),
    );
    t.case(
        "nested-path-inside",
        Person::select(|p| p.friends().select(|f| (f.best_friend().name(), f.pets()))),
    );
    t.case("after-path", Person::select(|p| p.best_friend().friends().select(|f| f.name())));
    t.case("empty", Person::select(|p| p.friends().select(|_| ())));
    t.case(
        "absent-items",
        Person::select(|p| p.friends().select(|f| (f.name(), None::<Field<()>>, (), f.hobby()))),
    );
    t.case(
        "member-itself",
        Person::select(|p| p.friends().select(|f| fields! { friend: f.clone(), name: f.name() })),
    );
    t.case("across-packages", Article::select(|a| a.author().select(|p| (p.name(), p.best_friend().name()))));
    t.case(
        "subclass",
        Employee::select(|e| e.best_friend().select(|b| fields! { name: b.name(), dept: b.department() })),
    );
    t.case("outer-path", Person::select(|p| p.friends().select(|f| (f.name(), p.name()))));
    t.case(
        "outer-computed",
        Person::select(|p| p.friends().select(|f| f.name().concat(p.name()).named("both"))),
    );
    t.case(
        "outer-named",
        Person::select(|p| p.friends().select(|f| fields! { name: f.name(), of: p.name() })),
    );
    t.case("outer-through", Person::select(|p| p.friends().select(|_| p.best_friend().name().named("mate"))));
    t.case(
        "outer-two",
        Person::select(|p| {
            p.friends().select(|f| f.friends().select(|g| fields! { a: p.name(), b: f.name(), c: g.name() }))
        }),
    );
    t.case("outer-relation", Person::select(|p| p.friends().select(|f| (f.name(), p.best_friend()))));
    t.case("outer-set", Person::select(|p| p.friends().select(|f| (f.name(), p.nick_names()))));
    t.case(
        "outer-node",
        Person::select(|p| p.friends().select(|f| fields! { name: f.name(), of: p.clone() })),
    );
    t.case(
        "outer-size",
        Person::select(|p| p.friends().select(|f| fields! { name: f.name(), n: p.friends().size() })),
    );
    t.case(
        "twice",
        Person::select(|p| {
            fields! {
                names: p.friends().select(|f| f.name()),
                hobbies: p.friends().select(|f| f.hobby()),
            }
        }),
    );
    t.case(
        "twice-filtered",
        Person::select(|p| {
            fields! {
                players: p.friends().where_(|f| f.hobby().equals("Chess")).select(|f| f.name()),
                others: p.friends().where_(|f| f.hobby().equals("Jogging")).select(|f| f.name()),
            }
        }),
    );
}

pub fn select_class_relation(t: &mut Feature) {
    t.case("relation", Article::select(|a| (a.topics(), a.main_topic())));
    t.case("root-properties", Article::select(|a| (a.topics().label(), a.main_topic().label())));
    t.case("path", Article::select(|a| a.topics().as_::<Topic>().name()));
    t.case("path-single", Article::select(|a| a.main_topic().as_::<Topic>().name()));
    t.case("subselect", Article::select(|a| a.topics().as_::<Topic>().select(|t| t.name())));
    t.case("subselect-root", Article::select(|a| a.topics().select(|t| t.label())));
    t.case(
        "filter",
        Article::select(|a| a.topics().as_::<Topic>().where_(|t| t.name().equals("Birds")).name()),
    );
    t.case(
        "quantifier",
        Article::select(|a| a.title())
            .where_(|a| a.topics().as_::<Topic>().some(|t| t.name().equals("Birds"))),
    );
    t.case(
        "nested-quantifier",
        Article::select(|a| a.title())
            .where_(|a| a.topics().as_::<Topic>().some(|t| t.broader().every(|b| b.name().equals("Nature")))),
    );
    t.case("equals", Article::select(|a| a.title()).where_(|a| a.topics().equals(field("Topic1"))));
    t.case("sort", Article::select(|a| a.title()).order_by(|a| a.topics().as_::<Topic>().name()));
    t.no_compile("own-property", "a node without a shape has no method for the property");
}

pub fn select_all(t: &mut Feature) {
    t.case("shape", Person::select_all());
    t.case("subclass", Employee::select_all());
    t.case("three-levels", PressReleaseShape::select_all());
    t.case("builder", Metric::query().select_all());
    t.case("relation", Person::select(|p| p.best_friend().select_all()));
    t.case("relation-set", Person::select(|p| p.friends().select_all()));
    t.case("cast", Person::select(|p| p.pets().as_::<Dog>().select_all()));
    t.case("filtered", Person::select(|p| p.friends().where_(|f| f.name().equals("Moa")).select_all()));
    t.case("no-properties", Part::select_all());
}

pub fn select_inline_filter(t: &mut Feature) {
    t.case("relation", Person::select(|p| p.friends().where_(|f| f.name().equals("Moa"))));
    t.case("then-path", Person::select(|p| p.friends().where_(|f| f.name().equals("Moa")).name()));
    t.case(
        "second-segment",
        Person::select(|p| p.best_friend().friends().where_(|f| f.name().equals("Moa")).hobby()),
    );
    t.case(
        "first-of-three",
        Person::select(|p| p.friends().where_(|f| f.name().equals("Moa")).best_friend().hobby()),
    );
    t.case(
        "subselect",
        Person::select(|p| {
            p.friends().where_(|f| f.hobby().equals("Chess")).select(|f| (f.name(), f.hobby()))
        }),
    );
    t.case(
        "nested-subselects",
        Person::select(|p| {
            p.friends().where_(|f| f.name().equals("Moa")).select(|f| {
                let jinxes = f.friends().where_(|g| g.name().equals("Jinx"));
                (f.name(), jinxes.select(|g| g.hobby().named("hobby")))
            })
        }),
    );
    t.case("named", Person::select(|p| p.friends().where_(|f| f.name().equals("Moa")).named("moas")));
    t.case(
        "and",
        Person::select(|p| p.friends().where_(|f| f.name().equals("Moa") & f.hobby().equals("Jogging"))),
    );
    t.case("expression", Person::select(|p| p.friends().where_(|f| f.name().strlen().gt(3)).name()));
    t.case(
        "quantifier",
        Person::select(|p| p.friends().where_(|f| f.friends().some(|g| g.name().equals("Moa"))).name()),
    );
    t.case("literal", Person::select(|p| p.hobby().where_(|h| h.equals("Jogging"))));
    t.case("literal-nested", Person::select(|p| p.best_friend().hobby().where_(|h| h.equals("Jogging"))));
    t.case("member-itself", Person::select(|p| p.friends().where_(|f| f.equals(entity("p2"))).name()));
    t.case(
        "member-one-of",
        Person::select(|p| p.friends().where_(|f| f.one_of([entity("p2"), entity("p3")])).name()),
    );
    t.case("count", Person::select(|p| p.friends().where_(|f| f.hobby().equals("Chess")).size()));
    t.case(
        "twice",
        Person::select(|p| {
            let moas = p.friends().where_(|f| f.name().equals("Moa"));
            moas.friends().where_(|f| f.name().equals("Jinx"))
        }),
    );
    t.no_compile("not-a-condition", "a text property is no condition");
    let moas = |friends: <Person as Shape>::Fields<Person, Many>| friends.where_(|f| f.name().equals("Moa"));
    t.case(
        "count-named",
        Person::select(|p| fields! { all: p.friends().size(), moas: moas(p.friends()).size() }),
    );
    t.case("count-second-segment", Person::select(|p| moas(p.best_friend().friends()).size()));
    t.case("count-first-segment", Person::select(|p| moas(p.friends()).friends().size()));
    t.case(
        "count-subselect",
        Person::select(|p| {
            p.friends().select(|f| fields! { name: f.name(), moas: moas(f.friends()).size() })
        }),
    );
    t.case(
        "boolean-property",
        Person::select(|p| p.friends().where_(|f| f.is_real_person() & f.name().equals("Moa")).name()),
    );
    t.case("outer-path", Person::select(|p| p.friends().where_(|f| f.name().equals(p.name())).name()));
    t.case(
        "outer-subselect",
        Person::select(|p| p.friends().where_(|f| f.hobby().equals(p.hobby())).select(|f| f.name())),
    );
    t.case(
        "outer-nested",
        Person::select(|p| {
            p.friends().select(|f| {
                f.friends().where_(|g| g.name().equals(p.name()) | g.name().equals(f.name())).name()
            })
        }),
    );
    t.case(
        "outer-count",
        Person::select(|p| p.friends().where_(|f| f.hobby().equals(p.hobby())).size().named("n")),
    );
    t.case("computed", Person::select(|p| p.hobby().where_(|h| h.equals("Go")).strlen().named("len")));
}

pub fn select_size(t: &mut Feature) {
    t.case("relation", Person::select(|p| p.friends().size()));
    t.case("literal", Person::select(|p| p.nick_names().size()));
    t.case("nested", Person::select(|p| p.friends().friends().size()));
    t.case("named", Person::select(|p| p.friends().size().named("numFriends")));
    t.case(
        "subselect",
        Person::select(|p| {
            p.friends().select(|f| fields! { name: f.name(), numFriends: f.friends().size() })
        }),
    );
    t.case("two", Person::select(|p| fields! { friends: p.friends().size(), nicks: p.nick_names().size() }));
    // Core forgets the label of `.as('howMany')`; here a name is given in one way, `named`.
    t.case("label", Person::select(|p| p.friends().size()));
}

pub fn select_nested_paging(t: &mut Feature) {
    t.case("limit", Person::select(|p| p.friends().select(|f| f.name()).limit(3)));
    t.case("limit-offset", Person::select(|p| p.friends().select(|f| f.name()).limit(3).offset(6)));
    t.case("order-label", Person::select(|p| p.friends().select(|f| f.name()).order_by(|f| f.name())));
    t.case(
        "order-direction",
        Person::select(|p| p.friends().select(|f| f.name()).order_by_desc(|f| f.hobby())),
    );
    t.case(
        "order-list",
        Person::select(|p| p.friends().select(|f| f.name()).order_by_desc(|f| (f.hobby(), f.name()))),
    );
    t.case(
        "order-callback",
        Person::select(|p| p.friends().select(|f| f.name()).order_by_desc(|f| f.birth_date())),
    );
    t.case(
        "order-callback-list",
        Person::select(|p| p.friends().select(|f| f.name()).order_by(|f| [f.hobby(), f.name()])),
    );
    t.case(
        "everything",
        Person::select(|p| {
            p.friends()
                .where_(|f| f.hobby().equals("Chess"))
                .select(|f| fields! { name: f.name(), friends: f.friends().size() })
                .order_by_desc(|f| f.name())
                .limit(5)
                .offset(10)
                .named("top")
        }),
    );
    t.case(
        "two-levels",
        Person::select(|p| {
            p.friends()
                .select(|f| (f.name(), f.friends().select(|g| g.name()).order_by(|g| g.name()).limit(2)))
                .limit(4)
        }),
    );
    t.case("zero", Person::select(|p| p.friends().select(|f| f.name()).limit(0)));
    t.case(
        "order-path",
        Person::select(|p| p.friends().select(|f| f.name()).order_by(|f| f.best_friend().name())),
    );
    t.case(
        "order-filtered",
        Person::select(|p| {
            let friends = p.friends().select(|f| f.name());
            friends.order_by(|f| f.friends().where_(|g| g.name().equals("Moa")))
        }),
    );
    t.case("order-outer", Person::select(|p| p.friends().select(|f| f.name()).order_by(|_| p.name())));
    t.no_compile("limit-negative", "a limit is a u64");
}

pub fn select_cast(t: &mut Feature) {
    t.case(
        "same-shape",
        Person::select(|p| p.name()).where_(|p| p.best_friend().as_::<Person>().name().equals("Moa")),
    );
    t.case(
        "behind-set",
        Article::select(|a| a.title())
            .where_(|a| a.related().topics().as_::<Topic>().some(|t| t.name().equals("Birds"))),
    );
    t.case("declaring-shape", Notice::select(|n| n.entries().as_::<PressReleaseShape>().status()));
    t.case("subselect-empty", Person::select(|p| p.pets().as_::<Dog>().select(|_| ())));
    t.case("subselect-empty-limit", Person::select(|p| p.pets().as_::<Dog>().select(|_| ()).limit(2)));
    t.case("set", Person::select(|p| p.pets().as_::<Dog>().guard_dog_level()));
    t.case("single", Person::select(|p| p.first_pet().as_::<Dog>().guard_dog_level()));
    t.case("inherited-property", Person::select(|p| p.pets().as_::<Dog>().best_friend()));
    t.case("alone", Person::select(|p| p.pets().as_::<Dog>()));
    t.case("nested", Person::select(|p| p.best_friend().first_pet().as_::<Dog>().guard_dog_level()));
    t.case("to-employee", Person::select(|p| p.friends().as_::<Employee>().department()));
    t.case("deeper-shape", Article::select(|a| a.related().as_::<PressReleaseShape>().contacts()));
    t.case("unrelated-base", Article::select(|a| a.license().as_::<Topic>().name()));
    t.case(
        "subselect",
        Person::select(|p| p.pets().as_::<Dog>().select(|d| (d.guard_dog_level(), d.best_friend()))),
    );
    t.case(
        "subselect-named",
        Person::select(|p| {
            p.pets().as_::<Dog>().select(|d| d.guard_dog_level().named("level")).named("dogs")
        }),
    );
    t.case(
        "filter",
        Person::select(|p| p.pets().as_::<Dog>().where_(|d| d.guard_dog_level().gt(2)).guard_dog_level()),
    );
    t.case(
        "filter-then-subselect",
        Person::select(|p| {
            p.pets().as_::<Dog>().where_(|d| d.guard_dog_level().gt(2)).select(|d| d.guard_dog_level())
        }),
    );
    t.case(
        "two-casts",
        Person::select(|p| p.best_friend().as_::<Employee>().first_pet().as_::<Dog>().guard_dog_level()),
    );
}

pub fn select_type(t: &mut Feature) {
    let names = || Person::select(|p| p.name());
    t.case("subject", Person::select(|p| (p.name(), p.types())));
    t.case("named", Person::select(|p| p.types().named("kind")));
    t.case("nested", Person::select(|p| (p.best_friend().types(), p.friends().types())));
    t.case("subselect", Person::select(|p| p.friends().select(|f| (f.name(), f.types()))));
    t.case("label", Person::query().select_fields(["name", "$type"]));
    t.case("where", names().where_(|p| p.types().equals(field("Topic"))));
    t.case("where-both", names().where_(|p| p.types().equals(field("A")) & p.types().equals(field("B"))));
    t.case("where-not", names().where_(|p| !p.types().equals(field("Topic"))));
    t.case("where-some", names().where_(|p| p.types().some(|t| t.one_of([field("A"), field("B")]))));
    t.case("where-none", names().where_(|p| p.types().none(|t| t.equals(field("Topic")))));
    t.case("where-nested", names().where_(|p| p.friends().types().equals(field("Topic"))));
    t.case(
        "where-in-quantifier",
        names().where_(|p| p.friends().some(|f| f.types().equals(field("Topic")) & f.name().equals("Moa"))),
    );
    t.case("sort", names().order_by(|p| p.best_friend().types()));
}

/// What a component that shows a person needs.
fn person_card() -> Select<Person, impl Send + 'static> {
    Person::select(|p| fields! { name: p.name(), hobby: p.hobby() })
}

pub fn select_preload(t: &mut Feature) {
    let card = person_card();
    t.case("field", Person::select(|p| (p.hobby(), p.best_friend().preload_for(&card))));
    t.case("field-set", Person::select(|p| p.friends().preload_for(&card)));
    let fields = Person::fields(|p| (p.name(), p.hobby()));
    t.case("fieldset-component", Person::select(|p| p.best_friend().preload_for(&fields)));
    let first = Person::fields(|p| fields! { first: p.nick_names().min() });
    t.case("field-min", Person::select(|p| p.best_friend().preload_for(&first)));
    t.case("builder", Person::select(|p| p.name()).preload(|p| p.best_friend(), &card));
    t.case(
        "builder-two",
        Person::query()
            .preload(|p| p.friends(), &card)
            .preload(|p| p.best_friend(), &card)
            .select(|p| p.name()),
    );
    t.case("builder-alone", Person::query().preload(|p| p.best_friend(), &card));
    t.case(
        "filtered",
        Person::select(|p| p.friends().where_(|f| f.hobby().equals("Chess")).preload_for(&card)),
    );
}

pub fn select_target(t: &mut Feature) {
    let names = || Person::select(|p| p.name());
    t.case("reference", names().for_(entity("p1")));
    t.case("string", names().for_("https://data.example.org/p1"));
    t.case("prefixed", names().for_("ex:p1"));
    t.case("scheme", names().for_("urn:person:p1"));
    t.case("reference-not-expanded", names().for_(linked_core::iri("ex:p1")));
    t.case("null", names().for_(None::<&str>));
    t.case("several", names().for_all([entity("p1"), entity("p2")]));
    t.case("several-strings", names().for_all(("ex:p1", entity("p2"))));
    t.case("several-none", names().for_all(Vec::<linked_core::Iri>::new()));
    t.case("all-after-one", names().for_(entity("p1")).all());
    t.case("one-after-several", names().for_all([entity("p1")]).for_(entity("p2")));
    t.case("after-null", names().for_(None::<&str>).for_(entity("p1")));
    t.case("one", names().one());
    t.case("one-filtered", names().where_(|p| p.equals(entity("p1"))).one());
    t.case("one-sorted", names().order_by_desc(|p| p.name()).one());
    t.case("one-after-limit", names().limit(5).one());
    t.case("limit-after-one", names().one().limit(5));
    t.case("all-after-first", names().limit(5).one().all());
    let (p1, p2) = (|| entity("p1"), || entity("p2"));
    let nobody = None::<&str>;
    t.case("null-after-one", names().for_(p1()).for_(nobody));
    t.case("null-after-several", names().for_all([p1()]).for_(nobody));
    t.case("several-after-null", names().for_(nobody).for_all([p1()]));
    t.case("all-after-null", names().for_(nobody).all());
    t.case("one-after-one", names().for_(p1()).for_(p2()));
    t.case("several-after-one", names().for_(p1()).for_all([p2()]));
    t.case("several-after-several", names().for_all([p1()]).for_all([p2()]));
    t.case("all-after-several", names().for_all([p1()]).all());
    t.case("none-after-one", names().for_(p1()).for_all(()));
    t.case("one-after-none", names().for_all(()).for_(p1()));
    t.case("all-after-none", names().for_all(()).all());
    t.case("null-after-none", names().for_all(()).for_(nobody));
    t.case("none-first", names().for_all(()).one());
    t.case("several-repeated", names().for_all([p1(), p1()]));
    t.case("several-after-first", names().one().for_all([p1(), p2()]));
    t.case("several-first", names().for_all([p1(), p2()]).one());
    t.case("for-after-limit", names().limit(5).for_(p1()));
    t.case("unknown-prefix", names().for_("nope:p1"));
    t.case("no-iri", names().for_("p1"));
}

pub fn select_paging(t: &mut Feature) {
    let names = || Person::select(|p| p.name());
    t.case("limit", names().limit(10));
    t.case("offset", names().offset(20));
    t.case("both", names().offset(20).limit(10));
    t.case("zero", names().limit(0).offset(0));
    t.case("last-wins", names().limit(10).limit(3));
    t.no_compile("limit-negative", "a limit is a u64");
    t.no_compile("limit-fraction", "a limit is a u64");
    t.no_compile("offset-negative", "an offset is a u64");
}

pub fn select_sort(t: &mut Feature) {
    let names = || Person::select(|p| p.name());
    t.case("ascending", names().order_by(|p| p.name()));
    t.case("descending", names().order_by_desc(|p| p.name()));
    t.case("several", names().order_by_desc(|p| (p.hobby(), p.name())));
    t.case("nested", names().order_by(|p| p.best_friend().name()));
    t.case("relation", names().order_by(|p| p.best_friend()));
    t.case("subject", names().order_by(|p| p));
    t.case("subject-last", names().order_by(|p| (p.name(), p)));
    // `sortBy` is an older name of `orderBy` in core; there is one name here.
    t.case("old-name", names().order_by_desc(|p| p.name()));
    t.case("expression", names().order_by_desc(|p| p.hobby().strlen()));
    t.case("expression-and-path", names().order_by(|p| (p.hobby().lcase(), p.name())));
    t.case("filtered", names().order_by(|p| p.friends().where_(|f| f.name().equals("Anna")).hobby()));
    t.case(
        "filtered-second",
        names().order_by_desc(|p| p.best_friend().friends().where_(|f| f.name().equals("Anna")).hobby()),
    );
    t.case(
        "filtered-and",
        names().order_by(|p| {
            p.friends().where_(|f| f.name().equals("Anna") & f.hobby().equals("Chess")).birth_date()
        }),
    );
    t.case(
        "filtered-cast",
        names().order_by(|p| p.pets().as_::<Dog>().where_(|d| d.guard_dog_level().gt(1)).guard_dog_level()),
    );
    t.case("cast", names().order_by(|p| p.first_pet().as_::<Dog>().guard_dog_level()));
    t.case("replaced", names().order_by(|p| p.hobby()).order_by(|p| p.name()));
    t.no_compile("aggregate", "a count is no sort key of a select");
    t.no_compile("string", "a sort key is a path or an expression");
    t.no_compile("nothing", "a sort key is a path or an expression");
    t.case(
        "filtered-class-relation",
        Article::select(|a| a.title())
            .order_by(|a| a.topics().as_::<Topic>().where_(|t| t.name().equals("Birds")).name()),
    );
}

pub fn select_minus(t: &mut Feature) {
    let names = || Person::select(|p| p.name());
    t.case("shape", names().minus_shape::<Employee>());
    t.case("condition", names().minus(|p| p.hobby().equals("Chess")));
    t.case("condition-and", names().minus(|p| p.hobby().equals("Chess") & p.name().equals("Moa")));
    t.case("condition-quantifier", names().minus(|p| p.friends().some(|f| f.name().equals("Moa"))));
    t.case("condition-term", names().minus(|p| p.is_blank()));
    t.case("property", names().minus(|p| p.hobby()));
    t.case("properties", names().minus(|p| (p.hobby(), p.nick_names())));
    t.case("nested", names().minus(|p| [p.best_friend().name()]));
    t.case("nested-mixed", names().minus(|p| (p.hobby(), p.best_friend().friends().name())));
    t.case("relation", names().minus(|p| p.friends()));
    t.case("inherited", Employee::select(|e| e.name()).minus(|e| (e.name(), e.hobby())));
    t.case(
        "several",
        names().minus_shape::<Employee>().minus(|p| p.hobby().equals("Chess")).minus(|p| p.friends()),
    );
    t.case("filtered-path", names().minus(|p| p.friends().where_(|f| f.hobby().equals("Go"))));
    t.case("size", names().minus(|p| p.friends().size().gt(1)));
}

pub fn select_graphs(t: &mut Feature) {
    let names = || Person::select(|p| p.name());
    let (a, b) = ("https://data.example.org/graph/a", "https://data.example.org/graph/b");
    t.case("one", names().from(a));
    t.case("several", names().from([b, a, b]));
    t.case(
        "portable",
        names().from([
            graphs::default,
            graphs::union,
            graphs::allOntologies,
            graphs::allShapes,
            graphs::registry,
        ]),
    );
    t.case("urn", names().from("urn:graph:a"));
    t.case(
        "last",
        names().from("urn:graph:a").where_(|p| p.name().equals("Moa")).order_by(|p| p.name()).limit(1),
    );
    t.case("replaced", names().from("urn:graph:a").from("urn:graph:b"));
    t.case("empty", names().from(Vec::<String>::new()));
    t.case("relative", names().from("graph/a"));
    t.case("spaces", names().from("https://data.example.org/graph a"));
}

pub fn select_builder(t: &mut Feature) {
    let names = || Person::select(|p| p.name());
    let person = "https://linked.cm/shape/core/Person";
    t.case("labels", Person::query().select_fields(["name", "friends"]));
    t.case("shape-iri", Select::from_shape(person).select_fields(["name"]));
    t.case(
        "iri-callback",
        Select::<Dynamic>::from_shape(person)
            .select(|p| p.value("name"))
            .where_(|p| p.value("name").equals("Moa")),
    );
    t.case("fieldset", Person::query().select_fields(Person::fields(|p| (p.name(), p.friends().name()))));
    t.case("replaced", names().select(|p| p.hobby()));
    t.case(
        "everything",
        names()
            .from("urn:graph:a")
            .minus_shape::<Employee>()
            .order_by(|p| p.name())
            .where_(|p| p.hobby().equals("Chess"))
            .for_all([entity("p1"), entity("p2")])
            .offset(5)
            .limit(10),
    );
    t.case("unknown-shape", Select::from_shape("https://example.org/shape/Unknown").select_fields(["name"]));
    t.case("unknown-label", Person::query().select_fields(["nope"]));
    t.case("unknown-property", Select::from_shape(person).select(|p| p.value("nope")));
    t.case("unknown-nested", Select::from_shape(person).select(|p| p.node("bestFriend").value("nope")));
    let moa = || names().where_(|p| p.name().equals("Moa"));
    t.case("where-replaced", moa().where_(|p| p.hobby().equals("Chess")));
    t.case(
        "where-three",
        moa().where_(|p| p.hobby().equals("Chess")).where_(|p| p.birth_date().is_defined()),
    );
    t.case("where-or", moa().where_(|p| p.hobby().equals("Chess") | p.hobby().equals("Go")));
    t.case(
        "where-quantifier",
        names()
            .where_(|p| p.name().equals("Semmy"))
            .where_(|p| p.friends().some(|f| f.name().equals("Jinx"))),
    );
}

pub fn select_combinations(t: &mut Feature) {
    let named = || Person::select(|p| p.name().named("name"));
    t.case(
        "subselect-three",
        Person::select(|p| p.friends().select(|f| (f.name(), f.hobby(), f.birth_date()))),
    );
    t.case(
        "subselect-single-three",
        Person::select(|p| p.best_friend().select(|b| (b.name(), b.hobby(), b.is_real_person()))),
    );
    t.case(
        "path-and-subselect",
        Person::select(|p| (p.name(), p.friends().select(|f| fields! { name: f.name(), hobby: f.hobby() }))),
    );
    t.case(
        "two-subselects",
        Person::select(|p| {
            (
                p.friends().select(|f| f.name().named("name")),
                p.best_friend().select(|f| f.hobby().named("hobby")),
            )
        }),
    );
    t.case(
        "subselect-one",
        Person::select(|p| p.friends().select(|f| fields! { name: f.name(), hobby: f.hobby() }))
            .where_(|p| p.equals(entity("p1")))
            .one(),
    );
    t.case(
        "minus-chain",
        Person::select(|p| p.name()).minus_shape::<Employee>().minus(|p| p.hobby().equals("Chess")),
    );
    t.case("minus-mixed", Person::select(|p| p.name()).minus(|p| (p.hobby(), p.best_friend().name())));
    t.case("computed-named", Person::select(|p| p.name().strlen().named("nameLen")));
    t.case("computed-nested", Person::select(|p| p.best_friend().name().ucase()));
    t.case("computed-in-list", Person::select(|p| (p.name(), p.name().strlen())));
    t.case("named-where-computed", named().where_(|p| p.name().strlen().gt(5)));
    t.case("named-where-arithmetic", named().where_(|p| (p.name().strlen() + 10).lt(100)));
    t.case("named-where-range", named().where_(|p| p.name().strlen().gt(5) & p.name().strlen().lt(20)));
    t.case("named-where-mixed", named().where_(|p| p.name().equals("Bob") & p.name().strlen().gt(3)));
    t.case("named-where-nested", named().where_(|p| p.best_friend().name().strlen().gt(3)));
    t.case(
        "computed-field-and-where",
        Person::select(|p| fields! { name: p.name(), nameLen: p.name().strlen() })
            .where_(|p| p.name().strlen().gt(2)),
    );
    t.case("report", report());
}

fn report() -> Select<Article, impl Send + 'static> {
    Article::select(|a| {
        fields! {
            title: a.title(),
            words: a.word_count(),
            long: a.word_count().gt(1000),
            author: a.author().select(|p| fields! { name: p.name(), friends: p.friends().size() }),
            sections: a
                .sections()
                .where_(|s| s.position().gt(0))
                .select(|s| (s.heading(), s.subsections().select(|sub| sub.heading())))
                .order_by(|s| s.position())
                .limit(20),
            topics: a.topics().as_::<Topic>().select(|t| t.name()),
            keywords: a.keywords(),
            best: a.rating().max(),
        }
    })
    .where_(|a| {
        a.status().one_of(["draft", "published"])
            & a.author().name().equals("Moa")
            & a.title().contains("delta")
    })
    .minus(|a| a.published().equals(false))
    .order_by_desc(|a| (a.published_on(), a.title().lcase()))
    .limit(10)
    .offset(20)
    .from(["urn:graph:a", "urn:graph:b"])
}

pub fn select_list_refusals(t: &mut Feature) {
    let reason = "a list is read as a whole: it has no methods to compare, count or walk it";
    for case in ["equals", "one-of", "count-distinct", "select", "where", "as"] {
        t.no_compile(case, reason);
    }
}

pub fn transactions(t: &mut Feature) {
    let names = || Person::select(|p| p.name());
    t.case("select", names().from("urn:graph:a").in_transaction("t-1"));
    t.case("create", Person::create(|p| p.name().set("Moa")).in_transaction("t-1"));
    t.case("update", Person::update(|p| p.name().set("Moa")).for_(entity("p1")).in_transaction("t-1"));
    t.case("delete", Person::delete(entity("p1")).in_transaction("t-1"));
    t.case("count", Person::count().in_transaction("t-1"));
    t.case("same-again", names().in_transaction("t-1").in_transaction("t-1"));
    t.case("other-id", names().in_transaction("t-1").in_transaction("t-2"));
    t.case("empty-id", names().in_transaction(""));
    t.case("step-after", names().in_transaction("t-1").limit(3));
    t.case("count-after", names().in_transaction("t-1").count());
    t.case("exists-after", names().in_transaction("t-1").exists());
    t.case("target-after", Person::update(|p| p.name().set("Moa")).in_transaction("t-1").for_(entity("p1")));
}

pub fn select_match(t: &mut Feature) {
    let articles = |p: &PersonFields| Article::match_(|a| a.author().equals(p));
    t.case("subselect", Person::select(|p| articles(&p).select(|a| a.title()).named("articles")));
    t.case("unnamed", Person::select(|p| (p.name(), articles(&p).select(|a| a.title()))));
    t.case("property", Person::select(|p| articles(&p).title()));
    t.case("nodes", Person::select(|p| articles(&p).named("articles")));
    t.case("all", Person::select(|_| Article::match_all().select(|a| a.title()).named("articles")));
    t.case("size", Person::select(|p| articles(&p).size().named("n")));
    t.case("size-all", Person::select(|_| Article::match_all().size().named("n")));
    t.case(
        "paging",
        Person::select(|p| {
            articles(&p).select(|a| a.title()).order_by(|a| a.title()).limit(2).named("articles")
        }),
    );
    t.case(
        "nested",
        Person::select(|p| {
            p.friends().select(|f| {
                Article::match_(|a| a.author().equals(&f) & a.title().equals(p.name()))
                    .select(|a| a.title())
                    .named("articles")
            })
        }),
    );
    t.case("sort", Person::select(|p| p.name()).order_by(|p| articles(&p).title()));
    t.no_compile("outside", "nodes that match are a part of a query, and no query by themselves");
}

pub fn select_shared_nodes(t: &mut Feature) {
    let texts = || {
        Person::select(|p| {
            (p.name(), p.best_friend().hobby().shared_as("hobby"), p.hobby().shared_as("hobby"))
        })
    };
    t.case("texts", texts());
    t.case(
        "matches",
        Person::select(|p| {
            let hobby = p.best_friend().hobby().shared_as("hobby");
            (p.name(), hobby.clone(), p.hobby().shared_with(&hobby))
        }),
    );
    t.case(
        "through-set",
        Person::select(|p| (p.name(), p.friends().hobby().shared_as("hobby"), p.hobby().shared_as("hobby"))),
    );
    t.case(
        "labels",
        Person::query().select_fields((
            "name",
            shared("bestFriend.hobby", "hobby"),
            shared("hobby", "hobby"),
        )),
    );
    t.case(
        "named",
        Person::select(|p| {
            fields! {
                theirs: p.best_friend().hobby().shared_as("hobby"),
                own: p.hobby().shared_as("hobby"),
            }
        }),
    );
    t.case(
        "relations",
        Person::select(|p| (p.friends().shared_as("mate"), p.best_friend().shared_as("mate"))),
    );
    t.case(
        "subselect",
        Person::select(|p| {
            (p.friends().shared_as("mate").select(|f| f.name()), p.best_friend().shared_as("mate"))
        }),
    );
    t.case(
        "filtered",
        Person::select(|p| {
            let mate = p.friends().where_(|f| f.name().equals("Moa")).shared_as("mate");
            (mate.clone(), p.best_friend().shared_with(&mate))
        }),
    );
    t.case(
        "nested",
        Person::select(|p| {
            (p.hobby().shared_as("hobby"), p.friends().select(|f| f.hobby().shared_as("hobby")))
        }),
    );
    t.case(
        "set",
        Person::select(|p| (p.nick_names().shared_as("nick"), p.friends().name().shared_as("nick"))),
    );
    t.case("set-matches", Person::select(|p| (p.name().shared_as("nick"), p.nick_names().shared_as("nick"))));
    t.case("one", Person::select(|p| (p.name(), p.hobby().shared_as("hobby"))));
    t.case(
        "with-min",
        Person::select(|p| {
            fields! {
                a: p.hobby().shared_as("hobby"),
                b: p.best_friend().hobby().shared_as("hobby"),
                first: p.friends().name().min(),
            }
        }),
    );
    t.case(
        "grouped",
        Person::select(|p| {
            fields! {
                hobby: p.hobby().shared_as("hobby"),
                mates: p.best_friend().hobby().shared_as("hobby"),
                n: expr::count(),
            }
        })
        .group_by(["hobby", "mates"]),
    );
    t.case(
        "in-condition",
        Person::select(|p| p.name()).where_(|p| p.hobby().shared_as("hobby").equals("Go")),
    );
    t.case(
        "onwards",
        Person::select(|p| (p.friends().shared_as("mate").name(), p.best_friend().shared_as("mate"))),
    );
    t.case("subject", Person::select(|p| (p.shared_as("me"), p.name())));
    t.case("empty-name", Person::select(|p| p.hobby().shared_as("")));
    t.case(
        "matches-unnamed",
        Person::select(|p| (p.hobby(), p.hobby().shared_with(&p.best_friend().hobby()))),
    );
    t.case("count", texts().count());
    t.case("exists", texts().exists());
}
