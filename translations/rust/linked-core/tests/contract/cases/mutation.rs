use linked_core::{
    expr, prelude::*, rdf_list, rdf_list_at, Create, Delete, Iri, NodeData, Resource, Update, Upsert,
};

use super::{day, entity, time};
use crate::shapes::*;
use crate::suite::Feature;

const NO_GRAPH: &str = "the wire has no graph in a mutation, so there is no method to name one";
const TOP_LEVEL_ID: &str = "the id of an update is its target; the data has no place for one";

fn iri_of<S: Shape>() -> &'static str {
    S::shape().id()
}

pub fn create(t: &mut Feature) {
    let quinn = || Person::node(|p| p.name().set("Quinn")).with_id(iri("ex:quinn"));
    t.case(
        "prefixed-ids",
        Person::create(|p| {
            (p.name().set("Moa"), p.best_friend().set(iri("ex:jinx")), p.friends().set([quinn()]))
        })
        .with_id(iri("ex:moa")),
    );
    t.case("with-prefixed-id", Person::create(|p| p.name().set("Moa")).with_id(iri("ex:moa")));
    t.case("literals", Person::create(|p| (p.name().set("Test Create"), p.hobby().set("Chess"))));
    t.case("order", Person::create(|p| (p.hobby().set("Chess"), p.name().set("Test Create"))));
    t.case(
        "every-kind",
        Person::create(|p| {
            (
                p.name().set("Moa"),
                p.birth_date().set(time("1990-05-17T00:00:00Z")),
                p.is_real_person().set(true),
                p.nick_names().set(["Mo", "M"]),
            )
        }),
    );
    t.case("reference", Person::create(|p| (p.name().set("Moa"), p.best_friend().set(entity("p2")))));
    t.case("references", Person::create(|p| p.friends().set([entity("p2"), entity("p3")])));
    t.case("single-in-list", Person::create(|p| p.nick_names().set("Mo")));
    t.case("empty-list", Person::create(|p| (p.name().set("Moa"), p.friends().set(Vec::<Iri>::new()))));
    t.case("nothing", Person::create(|_| ()));
    let moa = || Person::create(|p| p.name().set("Moa")).with_id("https://data.example.org/moa");
    // Core takes the id in the data, under two names, or from `withId`; here it is `with_id`.
    t.case("id", moa());
    t.case("id-reserved-key", moa());
    t.case("with-id", moa());
    t.case("undefined", Person::create(|p| (p.name().set("Moa"), p.hobby().unset())));
    t.case("null", Person::create(|p| (p.name().set("Moa"), p.hobby().unset())));
    t.case("expression", Person::create(|p| (p.name().set("Moa"), p.birth_date().set(expr::now()))));
    t.case("inherited", Employee::create(|e| (e.name().set("Moa"), e.department().set("Sales"))));
    t.case(
        "constrained",
        Article::create(|a| {
            (
                a.code().set("NL-12"),
                a.title().set("Birds of the delta"),
                a.status().set("draft"),
                a.rating().set(4.5),
                a.word_count().set(1200),
                a.tags().set(["birds", "delta"]),
                a.published().set(false),
                a.published_on().set(day("2024-03-01")),
                a.topics().set([field("Topic1")]),
                a.license().set(field("CC0")),
                a.sources().set(("field notes", entity("s1"))),
            )
        }),
    );
    t.case(
        "builder-iri",
        Create::from_shape("https://linked.cm/shape/core/Person").set(|p| p.property("name").set("Moa")),
    );
    t.case("last-set-wins", Person::create(|p| p.name().set("Moa")).set(|p| p.hobby().set("Go")));
    t.case("no-data", Create::<Person>::new());
    t.case("unknown-property", Create::from_shape(iri_of::<Person>()).set(|p| p.property("nope").set(1)));
    t.no_compile("into", NO_GRAPH);
    t.no_compile("into-empty", NO_GRAPH);
}

pub fn create_nested(t: &mut Feature) {
    let named = |name: &str| Person::node(|p| p.name().set(name));
    t.case("object", Person::create(|p| (p.name().set("Moa"), p.best_friend().set(named("Jinx")))));
    t.case("list", Person::create(|p| p.friends().set((entity("p2"), named("New Friend")))));
    t.case(
        "deep",
        Person::create(|a| {
            let c = Person::node(|c| (c.name().set("C"), c.friends().set([named("D")])));
            let b = Person::node(|b| (b.name().set("B"), b.best_friend().set(c)));
            (a.name().set("A"), a.best_friend().set(b))
        }),
    );
    let jinx = || named("Jinx").with_id("https://data.example.org/jinx");
    t.case("id", Person::create(|p| (p.name().set("Moa"), p.best_friend().set(jinx()))));
    t.case("id-reserved-key", Person::create(|p| (p.name().set("Moa"), p.best_friend().set(jinx()))));
    t.case(
        "id-only",
        Person::create(|p| (p.name().set("Moa"), p.best_friend().set(iri("https://data.example.org/jinx")))),
    );
    let dog = || Dog::node(|d| d.guard_dog_level().set(3));
    t.case("subclass", Person::create(|p| (p.name().set("Moa"), p.pets().set([dog()]))));
    t.case(
        "subclass-with-id",
        Person::create(|p| {
            (p.name().set("Moa"), p.first_pet().set(dog().with_id("https://data.example.org/rex")))
        }),
    );
    t.case("same-shape", Person::create(|p| (p.name().set("Moa"), p.best_friend().set(named("Jinx")))));
    t.case(
        "shape-for-unshaped",
        Article::update(|a| a.main_topic().set(Topic::node(|t| t.name().set("Birds")))).for_(entity("a1")),
    );
    t.case(
        "owned",
        Article::update(|a| {
            let part = Section::node(|s| (s.heading().set("One.a"), s.position().set(1)));
            a.sections().set([Section::node(|s| {
                (s.heading().set("One"), s.position().set(1), s.subsections().set([part]))
            })])
        })
        .for_(entity("a1")),
    );
    t.no_compile("unshaped", "a new node is made by a shape, so it always has one");
    t.case(
        "foreign-shape",
        Person::create(|p| (p.name().set("Moa"), p.first_pet().set(Metric::node(|m| m.counted().set(1))))),
    );
    t.case(
        "unknown-nested",
        Person::create(|p| {
            p.best_friend().set(NodeData::from_shape(iri_of::<Person>(), |f| f.property("nope").set(1)))
        }),
    );
    t.no_compile("nested-list", "a list is no value inside a list");
}

pub fn mutation_lists(t: &mut Feature) {
    let a1 = || entity("a1");
    let by_name = || Update::from_shape(iri_of::<Article>()).for_(entity("a1"));
    t.case("literals", Article::update(|a| a.keywords().set(["b", "a", "b"])).for_(a1()));
    t.case("nodes", Article::update(|a| a.contributors().set([entity("p2"), entity("p1")])).for_(a1()));
    t.case("mixed", Article::update(|a| a.references().set(("Atlas", entity("p1")))).for_(a1()));
    t.case("numbers", Article::update(|a| a.references().set((1, 2.5, true))).for_(a1()));
    t.case("empty", Article::update(|a| a.keywords().set(Vec::<String>::new())).for_(a1()));
    t.case("unset", Article::update(|a| a.keywords().unset()).for_(a1()));
    t.case("chain", Article::update(|a| a.extra().set(rdf_list(("a", entity("p1"))))).for_(a1()));
    t.case(
        "chain-base",
        Article::update(|a| a.extra().set(rdf_list_at("https://data.example.org/list", ["a", "b"])))
            .for_(a1()),
    );
    t.case("chain-empty", Article::update(|a| a.extra().set(rdf_list(()))).for_(a1()));
    // With `Article` the next four do not compile; by name they are refused when they are written.
    t.case("not-a-list", by_name().set(|a| a.property("keywords").set("a")));
    t.case("add", by_name().set(|a| a.property("keywords").add(["a"])));
    t.case("node-in-literals", by_name().set(|a| a.property("keywords").set([entity("p1")])));
    t.case("literal-in-nodes", by_name().set(|a| a.property("contributors").set(["p1"])));
    t.case("date-member", Article::update(|a| a.references().set([day("2020-01-01")])).for_(a1()));
}

pub fn update(t: &mut Feature) {
    t.case(
        "prefixed-references",
        Person::update(|p| {
            (
                p.best_friend().set(iri("ex:p2")),
                p.friends().add(iri("ex:p3")),
                p.friends().remove(iri("ex:p4")),
            )
        })
        .for_(iri("ex:p1")),
    );
    let chess = || Person::update(|p| p.hobby().set("Chess"));
    let p1 = || entity("p1");
    t.case("one", chess().for_(p1()));
    t.case("string-id", chess().for_("https://data.example.org/p1"));
    t.case("prefixed-id", chess().for_("ex:p1"));
    t.case("blank-id", chess().for_("_:b1"));
    t.case("plain-id", chess().for_(iri("p1")));
    t.case(
        "several",
        Person::update(|p| (p.hobby().set("Chess"), p.name().set("Moa"), p.is_real_person().set(false)))
            .for_(p1()),
    );
    t.case("unset-undefined", Person::update(|p| p.hobby().unset()).for_(p1()));
    t.case("unset-null", Person::update(|p| p.hobby().unset()).for_(p1()));
    t.case("unset-set", Person::update(|p| p.friends().unset()).for_(p1()));
    t.case("replace-set", Person::update(|p| p.friends().set([entity("p2")])).for_(p1()));
    t.case("replace-empty", Person::update(|p| p.friends().set(Vec::<Iri>::new())).for_(p1()));
    t.case("replace-literals", Person::update(|p| p.nick_names().set(["Mo", "M"])).for_(p1()));
    let bestie = || Person::node(|f| f.name().set("Bestie"));
    t.case("nested", Person::update(|p| p.best_friend().set(bestie())).for_(p1()));
    t.case(
        "nested-id",
        Person::update(|p| p.best_friend().set(bestie().with_id("https://data.example.org/bestie")))
            .for_(p1()),
    );
    t.case("reference", Person::update(|p| p.best_friend().set(entity("p2"))).for_(p1()));
    t.case("date", Person::update(|p| p.birth_date().set(day("2020-01-01"))).for_(p1()));
    t.case("nothing", Person::update(|_| ()).for_(p1()));
    t.case("partial", Article::update(|a| a.status().set("published")).for_(entity("a1")));
    t.case("builder", Update::<Person>::new().for_(p1()).set(|p| p.hobby().set("Chess")));
    // A second target is refused here; this is what results in core.
    t.case("last-target-wins", chess().for_(entity("p2")));
    t.case("no-target", chess());
    t.case("no-data", Update::<Person>::new().for_(p1()));
    t.no_compile("top-level-id", TOP_LEVEL_ID);
    t.case("unknown-prefix", chess().for_("nope:p1"));
    t.no_compile("into", NO_GRAPH);
}

pub fn update_set_change(t: &mut Feature) {
    let p1 = || entity("p1");
    let by_name = || Update::from_shape(iri_of::<Person>()).for_(entity("p1"));
    t.case("add", Person::update(|p| p.friends().add([entity("p2")])).for_(p1()));
    t.case("remove", Person::update(|p| p.friends().remove([entity("p2")])).for_(p1()));
    t.case(
        "both",
        Person::update(|p| (p.friends().remove([entity("p3")]), p.friends().add([entity("p2")]))).for_(p1()),
    );
    t.case("single-add", Person::update(|p| p.friends().add(entity("p2"))).for_(p1()));
    t.case("single-remove", Person::update(|p| p.friends().remove(entity("p2"))).for_(p1()));
    t.case(
        "add-nested",
        Person::update(|p| p.friends().add((Person::node(|f| f.name().set("New")), entity("p2")))).for_(p1()),
    );
    t.case(
        "add-subclass",
        Person::update(|p| p.pets().add(Dog::node(|d| d.guard_dog_level().set(1)))).for_(p1()),
    );
    // Literals have no `add` and `remove` with `Person`; by name they are refused.
    t.case("add-literals", by_name().set(|p| p.property("nickNames").add(["Mo"])));
    t.case("remove-literals", by_name().set(|p| p.property("nickNames").remove(["Mo"])));
    t.no_compile("other-key", "a change is made by a method: there are no keys to mix up");
}

pub fn update_expression(t: &mut Feature) {
    let (p1, m1) = (|| entity("p1"), || entity("m1"));
    t.case("callback", Dog::update(|d| d.guard_dog_level().set(d.guard_dog_level() + 1)).for_(entity("d1")));
    t.case("mixed", Person::update(|p| (p.name().set("Bob"), p.hobby().set(p.hobby().ucase()))).for_(p1()));
    t.case("nested-path", Person::update(|p| p.hobby().set(p.best_friend().name().ucase())).for_(p1()));
    t.case(
        "two-fields",
        Person::update(|p| {
            let friend = p.best_friend();
            (p.name().set(friend.name().ucase()), p.hobby().set(friend.hobby().lcase()))
        })
        .for_(p1()),
    );
    t.case("now", Person::update(|p| p.birth_date().set(expr::now())).for_(p1()));
    t.case(
        "if-then",
        Metric::update(|m| m.counted().set(expr::if_then(m.counted().gt(10), 10, m.counted() + 1)))
            .for_(m1()),
    );
    let more = || Metric::update(|m| m.counted().set(m.counted() + 1));
    t.case("for-all", more().for_all());
    t.case("where", more().where_(|m| m.counted().lt(10)));
    t.case("dates", Metric::update(|m| m.counted().set(m.joined_on().year())).for_(m1()));
    t.case("aggregate", Metric::update(|m| m.counted().set(expr::count())).for_(m1()));
    t.case("size", Metric::update(|m| m.counted().set(m.counted() + m.scores().size())).for_(m1()));
}

pub fn update_bulk(t: &mut Feature) {
    let chess = || Person::update(|p| p.hobby().set("Chess"));
    let archived = || Person::update(|p| p.hobby().set("Archived"));
    t.case("all", chess().for_all());
    t.case("where", archived().where_(|p| p.hobby().equals("Chess")));
    t.case("where-and", archived().where_(|p| p.hobby().equals("Chess") & p.is_real_person().equals(false)));
    t.case(
        "where-quantifier",
        Person::update(|p| p.hobby().set("Social")).where_(|p| p.friends().some(|f| f.name().equals("Moa"))),
    );
    t.case("where-computed", archived().where_(|p| p.name().strlen().gt(3)));
    // In core the later target counts. Here a second one is refused, and this is what results.
    t.case("all-after-one", chess().for_all());
    t.case("one-after-one", chess().for_(entity("p2")));
    const NO_LIST: &str = "a write to every node takes no argument";
    t.no_compile("all-list", NO_LIST);
    t.no_compile("all-empty-list", NO_LIST);
    t.no_compile("one-after-where", "an update that answers nothing for its many nodes has no for_()");
    let moa = || chess().where_(|p| p.name().equals("Moa"));
    t.case("where-after-one", chess().for_(entity("p1")).where_(|p| p.name().equals("Moa")));
    t.case("all-after-where", moa().for_all());
    t.case("where-after-all", chess().for_all().where_(|p| p.name().equals("Moa")));
    t.case("where-twice", moa().where_(|p| p.hobby().equals("Go")));
    t.case("where-node", chess().where_(|p| p.equals(entity("p1")) & p.name().equals("Moa")));
}

pub fn upsert(t: &mut Feature) {
    let moa = || Person::upsert(|p| p.name().set("Moa"));
    t.case("one", moa().for_(entity("p1")));
    t.case(
        "nested",
        Person::upsert(|p| {
            (p.name().set("Moa"), p.best_friend().set(Person::node(|f| f.name().set("Jinx"))))
        })
        .for_(entity("p1")),
    );
    t.case("set-change", Person::upsert(|p| p.friends().add([entity("p2")])).for_(entity("p1")));
    t.case("builder", Upsert::<Person>::new().set(|p| p.name().set("Moa")).for_("ex:p1"));
    t.case("no-target", moa());
    let one = "an upsert is about one known node: it has `for_node` only";
    t.no_compile("for-all", one);
    t.no_compile("where", one);
    t.no_compile("top-level-id", TOP_LEVEL_ID);
}

pub fn delete(t: &mut Feature) {
    t.case("one", Person::delete(entity("p1")));
    t.case("several", Person::delete([entity("p1"), entity("p2")]));
    t.case("strings", Person::delete(("ex:p1", "https://data.example.org/p2")));
    t.case("string", Person::delete("ex:p1"));
    t.case("duplicate", Person::delete([entity("p1"), entity("p1")]));
    t.case("prefixed-reference", Person::delete(iri("ex:p1")));
    t.case("all", Person::delete_all());
    t.case("all-builder", Person::delete_all());
    t.case("where", Person::delete_where(|p| p.hobby().equals("Chess")));
    t.case("where-builder", Person::delete_where(|p| p.name().strlen().gt(3)));
    t.case("where-quantifier", Person::delete_where(|p| p.friends().none(|f| f.name().is_defined())));
    t.case("builder-ids", Delete::from_shape(iri_of::<Person>(), [entity("p1")]));
    t.case("none", Person::delete(Vec::<Iri>::new()));
    const NO_LIST: &str = "a delete of every node takes no argument";
    t.no_compile("all-list", NO_LIST);
    t.no_compile("all-builder-list", NO_LIST);
    t.no_compile("no-mode", "every way to make a delete says which nodes");
    t.no_compile("into", NO_GRAPH);
    let moa = || Person::delete_where(|p| p.name().equals("Moa"));
    t.case("where-twice", moa().where_(|p| p.hobby().equals("Go")));
    t.case("where-after-all", Person::delete_all().where_(|p| p.name().equals("Moa")));
    t.case("where-after-ids", Person::delete(entity("p1")).where_(|p| p.name().equals("Moa")));
    t.no_compile("all-after-where", "delete_all() is a query of its own");
}

pub fn delete_shapeless(t: &mut Feature) {
    t.case("one", Resource::delete(entity("p1")));
    t.case("several", Resource::delete([entity("p1"), entity("p2")]));
    t.case("builder", Resource::delete("ex:p1"));
    t.case("none", Resource::delete(Vec::<Iri>::new()));
    t.case("where", Resource::delete(entity("p1")).where_(|p| p.is_iri()));
    t.no_compile("all", "a delete without a shape takes ids and has no other target");
    t.no_compile("into", NO_GRAPH);
}

pub fn validation_patterns(t: &mut Feature) {
    t.case("blank-no-break", Notice::create(|n| n.blank().set("\u{a0}")));
    t.case("blank-byte-order-mark", Notice::create(|n| n.blank().set("\u{feff}")));
    t.case("blank-line-separator", Notice::create(|n| n.blank().set("\u{2028}")));
    t.case("blank-next-line", Notice::create(|n| n.blank().set("\u{85}")));
    t.case("blank-separator", Notice::create(|n| n.blank().set("\u{1c}")));
    t.case("digits", Notice::create(|n| n.digits().set("\u{663}")));
    t.case("digits-line-end", Notice::create(|n| n.digits().set("12\n")));
    t.case("word", Notice::create(|n| n.word().set("é")));
    t.case("unit", Notice::create(|n| n.unit().set("🎻")));
    t.case("unit-next-line", Notice::create(|n| n.unit().set("\u{85}")));
    t.case("unit-line-separator", Notice::create(|n| n.unit().set("\u{2028}")));
    t.case("unit-return", Notice::create(|n| n.unit().set("\r")));
    t.case("point", Notice::create(|n| n.point().set("🎻")));
    t.case("dashed", Notice::create(|n| n.dashed().set("1-x")));
    t.case("dashed-other", Notice::create(|n| n.dashed().set("a")));
    t.case("letter", Notice::create(|n| n.letter().set("S")));
    t.case("letter-kelvin", Notice::create(|n| n.letter().set("\u{212a}")));
    t.case("letter-long-s", Notice::create(|n| n.letter().set("\u{17f}")));
    t.case("folded-long-s", Notice::create(|n| n.folded().set("\u{17f}")));
    t.case("folded-kelvin", Notice::create(|n| n.folded().set("\u{212a}")));
    t.case("folded-other", Notice::create(|n| n.folded().set("\u{e9}")));
    t.case("edge-long-s", Notice::create(|n| n.edge().set("\u{17f}x")));
    t.case("edge-other", Notice::create(|n| n.edge().set("\u{e9}x")));
    t.case("line", Notice::create(|n| n.line().set("no\u{2028}ok")));
    t.case("line-other", Notice::create(|n| n.line().set("nok")));
}

pub fn validation(t: &mut Feature) {
    let a1 = || entity("a1");
    let untitled = || Section::node(|s| s.position().set(1));
    // What the compiler refuses on a typed shape is refused on the same shape by name as well.
    let person = || Create::from_shape(iri_of::<Person>());
    let metric = || Create::from_shape(iri_of::<Metric>());
    t.case("missing-required", Section::create(|s| s.position().set(1)));
    t.case(
        "nested-required",
        Article::create(|a| (a.code().set("NL-1"), a.title().set("x"), a.sections().set([untitled()]))),
    );
    t.case("null-required", Section::update(|s| s.heading().unset()).for_(entity("s1")));
    t.case("nested-required-update", Article::update(|a| a.sections().set([untitled()])).for_(a1()));
    t.case("too-many", person().set(|p| p.property("name").set(["a", "b"])));
    t.case("disallowed", PressReleaseShape::update(|r| r.legacy_id().set("x")).for_(entity("r1")));
    // A date where the shape says text needs the shape without its types.
    let release = || Update::from_shape(iri_of::<PressReleaseShape>()).for_(entity("r1"));
    t.case("disallowed-computed", release().set(|r| r.property("legacyId").set(expr::now())));
    t.case("disallowed-context", release().set(|r| r.property("legacyId").set(Person::context("user"))));
    t.case("literal-for-relation", person().set(|p| p.property("bestFriend").set("Moa")));
    t.case("node-for-literal", person().set(|p| p.property("name").set(entity("p1"))));
    t.case("string-for-integer", metric().set(|m| m.property("count").set("1")));
    t.case("fraction-for-integer", Metric::create(|m| m.counted().set(1.5)));
    t.case("fraction-for-long", Metric::create(|m| m.views().set(1.5)));
    t.case("string-for-date", person().set(|p| p.property("birthDate").set("2020-01-01")));
    t.case("string-for-boolean", person().set(|p| p.property("isRealPerson").set("true")));
    t.case(
        "number-for-string",
        Update::from_shape(iri_of::<Article>()).set(|a| a.property("title").set(1)).for_(a1()),
    );
    t.case("nan", Metric::create(|m| m.score().set(f64::NAN)));
    t.case("infinity", Metric::create(|m| m.rating().set(f64::INFINITY)));
    t.case("bad-time", Article::update(|a| a.embargo().set("25:00:00")).for_(a1()));
    t.case("min-inclusive", Article::update(|a| a.rating().set(-1)).for_(a1()));
    t.case("max-inclusive", Article::update(|a| a.rating().set(5.1)).for_(a1()));
    t.case("min-exclusive", Article::update(|a| a.word_count().set(0)).for_(a1()));
    t.case("max-exclusive", Article::update(|a| a.word_count().set(1_000_000)).for_(a1()));
    t.case("min-length", Article::update(|a| a.title().set("")).for_(a1()));
    t.case("max-length", PressReleaseShape::update(|r| r.title().set("x".repeat(81))).for_(entity("r1")));
    t.case("pattern", Entry::update(|e| e.code().set("NL12")).for_(entity("e1")));
    t.case("in", Article::update(|a| a.status().set("lost")).for_(a1()));
    t.case("in-node", Article::update(|a| a.license().set(field("GPL"))).for_(a1()));
    t.case(
        "added-value",
        Update::from_shape(iri_of::<Person>())
            .set(|p| p.property("nickNames").add([entity("p1")]))
            .for_(entity("p1")),
    );
    t.case("bounds", Article::update(|a| (a.rating().set(5), a.word_count().set(1))).for_(a1()));
    t.case("pattern-flags", Entry::update(|e| e.code().set("nl-12")).for_(entity("e1")));
    t.case(
        "deactivated",
        Update::from_shape(iri_of::<Article>()).set(|a| a.property("remarks").set([entity("p1")])).for_(a1()),
    );
    t.case("undefined-required", Section::update(|s| s.heading().force_unset()).for_(entity("s1")));
    t.case(
        "undefined-required-create",
        Section::create(|s| (s.heading().force_unset(), s.position().set(1))),
    );
    t.case("mixed-kind", Article::update(|a| a.sources().set(("x", entity("p1")))).for_(a1()));
    t.case(
        "equals-not-checked",
        Article::update(|a| (a.published_on().set(day("2024-01-02")), a.updated_at().set(day("2024-01-01"))))
            .for_(a1()),
    );
    let wrong = NodeData::from_shape(iri_of::<Person>(), |p| p.property("isRealPerson").set("true"));
    let deep = (0..10).fold(wrong, |inner, _| Person::node(|p| p.best_friend().set(inner)));
    t.case("deep", Person::create(|p| p.best_friend().set(deep)));
}
