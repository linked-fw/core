package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.fixtures.notes.Field.field;
import static cm.linked.query.Linked.fields;

import cm.linked.Ref;
import cm.linked.fixtures.inventory.Part_;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person;
import cm.linked.fixtures.people.Person_;
import cm.linked.graph.ComponentsGraph_;
import cm.linked.graph.DraftGraph_;
import cm.linked.graph.GraphContent;
import cm.linked.graph.GraphPatch;
import cm.linked.graph.NamedGraph_;
import cm.linked.graph.OntologyGraph_;
import cm.linked.graph.ShapesGraph_;
import cm.linked.ontology.Graphs;
import cm.linked.query.Ask;
import cm.linked.query.Condition;
import cm.linked.query.Context;
import cm.linked.query.Query;
import cm.linked.query.Select;
import cm.linked.query.TripleTerms;
import cm.linked.query.Triples;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.Shape_;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Function;
import java.util.function.Supplier;

/** Counts, asks, context values, transactions, triples and graph queries. */
final class RawCases {

    /** Whoever is signed in, while nobody is. */
    /** Who the user is now; nobody, unless a case says so. */
    static final AtomicReference<Ref> CURRENT_USER = new AtomicReference<>();

    private static final Context USER = Context.named("user").withValue(CURRENT_USER::get);

    /** Whoever is signed in, when that is p3. */
    private static final Context P3 = USER.withValue(entity("p3"));

    private static final String GRAPH_ONLY = "a graph record only changes together with its graph, one graph at a time";

    private RawCases() {}

    private static Select<Person, Person_.Node> names() {
        return Person_.select(p -> p.name);
    }

    private static Supplier<? extends Query<?>> names(Function<Person_.Node, Condition> condition) {
        return () -> names().where(condition);
    }

    static void define(Cases cases) {
        counts(cases.feature("count"));
        asks(cases.feature("ask"));
        context(cases.feature("context"));
        transactions(cases.feature("transactions"));
        triples(cases.feature("triples"));
        terms(cases.feature("triples.terms"));
        graphs(cases.feature("graph-queries"));
    }

    private static void counts(Cases cases) {
        cases.query("shape", () -> Person_.count())
                .query("nobody-list", () -> Person_.select().forIds(List.of()).count())
                .query(
                        "where",
                        () -> Person_.select().where(p -> p.name.eq("Semmy")).count())
                .query(
                        "to-count",
                        () -> Person_.select().where(p -> p.name.eq("Semmy")).count())
                .query("projection-dropped", () -> Person_.select(p -> fields(p.name, p.friends().name))
                        .orderBy(p -> p.name)
                        .where(p -> p.name.eq("Semmy"))
                        .limit(10)
                        .offset(20)
                        .count())
                .query("one-subject", () -> Person_.select().forId(entity("p1")).count())
                .query("subjects", () -> Person_.select()
                        .forIds(entity("p1"), entity("p2"))
                        .count())
                .query("minus", () -> Person_.select()
                        .minus(Employee_.SHAPE)
                        .minus(p -> p.hobby)
                        .count())
                .query("context", () -> Person_.select().forId(USER).count())
                .query("nobody", () -> Person_.select().forId((String) null).count())
                .query("one", () -> Person_.select().one().count())
                .query("graphs", () -> Person_.select().from("urn:graph:a").count())
                .query("graphs-on-count", () -> Person_.count().from("urn:graph:a", Graphs.default_))
                .query("everything", () -> Person_.select()
                        .from("urn:graph:a")
                        .minus(Employee_.SHAPE)
                        .where(p -> p.name.eq("Moa"))
                        .forIds(entity("p1"))
                        .count())
                .query(
                        "aggregate-where",
                        () -> Metric_.select().where(m -> m.scores.max().gt(10)).count())
                .doesNotCompile(
                        "root-shape",
                        "a count of any shape would count every node there is",
                        "Shape_.count()",
                        "cannot find symbol")
                .query("context-where", () -> Person_.select()
                        .where(p -> p.bestFriend().eq(USER))
                        .count())
                .query("nobody-where", () -> Person_.select()
                        .where(p -> p.name.eq("Semmy"))
                        .forId((String) null)
                        .count());
    }

    private static void asks(Cases cases) {
        cases.query("by-id", () -> Person_.exists(entity("p1")))
                .query("nobody-list", () -> Person_.select().forIds(List.of()).exists())
                .query("by-string", () -> Person_.exists("ex:p1"))
                .query(
                        "where",
                        () -> Person_.select().where(p -> p.name.eq("Semmy")).exists())
                .query("projection-dropped", () -> Person_.select(p -> p.friends().name)
                        .orderBy(p -> p.name)
                        .forId(entity("p1"))
                        .offset(10)
                        .limit(50)
                        .exists())
                .query("subjects", () -> Person_.select()
                        .forIds(entity("p1"), entity("p2"))
                        .exists())
                .query("minus", () -> Person_.select()
                        .minus(Employee_.SHAPE)
                        .minus(p -> p.name.eq("Moa"))
                        .exists())
                .query("graphs", () -> Person_.select()
                        .from("urn:graph:a")
                        .where(p -> p.name.eq("Moa"))
                        .exists())
                .query("quantifier", () -> Person_.select()
                        .where(p -> p.friends().some(f -> f.name.eq("Moa")))
                        .exists())
                .query("shapeless", () -> Shape_.exists(entity("p1")))
                .query("shapeless-builder", () -> Ask.forNode(entity("p1")))
                .query("shapeless-graphs", () -> Ask.forNode(entity("p1")).from("urn:graph:a", "urn:graph:b"))
                .refused("no-graphs", () -> Ask.forNode(entity("p1")).from())
                .query("context-where", () -> Person_.select()
                        .where(p -> p.bestFriend().eq(USER))
                        .exists())
                .query("nobody", () -> Person_.select().forId((String) null).exists())
                .query("nobody-shapeless", () -> Ask.forNode(null));
    }

    private static void context(Cases cases) {
        cases.query("subject", () -> names().forId(USER))
                .query("subject-set", () -> names().forId(P3))
                .query("where", names(p -> p.bestFriend().eq(USER)))
                .query("where-set", names(p -> p.bestFriend().eq(P3)))
                .query("where-subject", names(p -> p.eq(USER)))
                .query("where-set-relation", names(p -> p.friends().eq(USER)))
                .query("where-some", names(p -> p.friends().some(f -> f.eq(USER))))
                .query("one-of", names(p -> p.bestFriend().oneOf(USER, entity("p2"))))
                .query("path", names(p -> p.name.eq(P3.as(Person_.SHAPE).name)))
                .query("path-other-shape", () -> Article_.select(a -> a.title)
                        .where(a -> a.author().name.eq(P3.as(Person_.SHAPE).name)))
                .refused(
                        "path-nested", names(p -> p.name.eq(P3.as(Person_.SHAPE).bestFriend().name)))
                .query("minus", () -> names().minus(p -> p.eq(USER)))
                .query(
                        "inline-filter",
                        () -> Person_.select(
                                p -> p.friends().where(f -> f.bestFriend().eq(USER)).name))
                .query("update-target", () -> Person_.update(p -> p.hobby("Chess"))
                        .forId(USER))
                .query("update-target-set", () -> Person_.update(p -> p.hobby("Chess"))
                        .forId(P3))
                .query("update-value-set", () -> Person_.update(p -> p.bestFriend(P3))
                        .forId(entity("p1")))
                .query("delete-set", () -> Person_.delete(P3))
                .query("upsert-target", () -> Person_.upsert(p -> p.hobby("Chess"))
                        .forId(USER))
                .query("update-value", () -> Person_.update(p -> p.bestFriend(USER))
                        .forId(entity("p1")))
                .query("update-computed", () -> Person_.update(
                                p -> p.name(P3.as(Person_.SHAPE).name.ucase()))
                        .forId(entity("p1")))
                .query("create-value", () -> Person_.create(p -> p.friends(entity("p2"), USER)))
                .query("add", () -> Person_.update(p -> p.addFriends(USER)).forId(entity("p1")))
                .query("remove-set", () -> Person_.update(p -> p.removeFriends(P3))
                        .forId(entity("p1")))
                .query("delete", () -> Person_.delete(USER))
                .query("subject-after-null", () -> names().forId((String) null).forId(USER))
                .query("subject-set-after-null", () -> names().forId((String) null)
                        .forId(P3))
                .query("subject-then-changed", () -> changing("p3", user -> names().forId(user)))
                .query("subject-then-set", () -> changing(null, user -> names().forId(user)))
                .query("subjects-then-changed", () -> changing("p3", user -> names().forIds(user, entity("p1"))))
                .query(
                        "update-target-then-changed",
                        () -> changing("p3", user -> Person_.update(p -> p.hobby("Chess"))
                                .forId(user)))
                .query(
                        "update-target-then-set",
                        () -> changing(null, user -> Person_.update(p -> p.hobby("Chess"))
                                .forId(user)))
                .query(
                        "upsert-target-then-changed",
                        () -> changing("p3", user -> Person_.upsert(p -> p.hobby("Chess"))
                                .forId(user)))
                .query(
                        "remove-then-changed",
                        () -> changing("p3", user -> Person_.update(p -> p.removeFriends(user))
                                .forId(entity("p1"))))
                .query(
                        "remove-then-set",
                        () -> changing(null, user -> Person_.update(p -> p.removeFriends(user))
                                .forId(entity("p1"))))
                .query("add-set", () -> Person_.update(p -> p.addFriends(P3)).forId(entity("p1")))
                .query("path-argument", () -> Article_.select(a -> a.title)
                        .where(a -> a.title.contains(P3.as(Person_.SHAPE).name)))
                .query(
                        "path-field",
                        () -> Person_.select(p -> fields(
                                p.name.as("mine"), P3.as(Person_.SHAPE).name.as("theirs"))))
                .query(
                        "path-field-other-shape",
                        () -> Article_.select(a -> fields(
                                a.title.as("title"), P3.as(Person_.SHAPE).name.as("theirs"))))
                .query("path-override", names(p -> p.name.eq(P3.as(Employee_.SHAPE).name)))
                .refused("quantifier", names(p -> P3.as(Person_.SHAPE).friends().some(f -> f.name.eq("Moa"))))
                .refused("remove-unset", () -> Person_.update(p -> p.removeFriends(USER))
                        .forId(entity("p1")))
                .refused("subjects-unset", () -> names().forIds(USER, entity("p1")))
                .query("path-size", names(p -> p.friends()
                        .size()
                        .gt(P3.as(Person_.SHAPE).friends().size())))
                .query(
                        "path-size-first",
                        names(p -> P3.as(Person_.SHAPE).friends().size().gt(1)))
                .query("path-size-other-shape", () -> Article_.select(a -> a.title)
                        .where(a ->
                                a.wordCount.gt(P3.as(Person_.SHAPE).friends().size())))
                .refused("sort", () -> names().orderBy(p -> P3.as(Person_.SHAPE).name))
                .query("sort-computed", () -> names().orderBy(p -> p.name.eq(P3.as(Person_.SHAPE).name)));
    }

    /** Builds a query for a user, who is another one by the time it is written. */
    private static Query<?> changing(String before, Function<Context, Query<?>> build) {
        AtomicReference<Ref> current = new AtomicReference<>(before == null ? null : entity(before));
        Query<?> query = build.apply(Context.named("user").withValue(current::get));
        current.set(entity("p4"));
        return query;
    }

    private static void transactions(Cases cases) {
        cases.query("select", () -> names().from("urn:graph:a").inTransaction("t-1"))
                .query("create", () -> Person_.create(p -> p.name("Moa")).inTransaction("t-1"))
                .query("update", () -> Person_.update(p -> p.name("Moa"))
                        .forId(entity("p1"))
                        .inTransaction("t-1"))
                .query("delete", () -> Person_.delete(entity("p1")).inTransaction("t-1"))
                .query("count", () -> Person_.count().inTransaction("t-1"))
                .query("same-again", () -> names().inTransaction("t-1").inTransaction("t-1"))
                .refused("other-id", () -> names().inTransaction("t-1").inTransaction("t-2"))
                .refused("empty-id", () -> names().inTransaction(""))
                // Nothing follows inTransaction in Java, so it stands at the end.
                .query("step-after", () -> names().limit(3).inTransaction("t-1"))
                .query("target-after", () -> Person_.update(p -> p.name("Moa"))
                        .forId(entity("p1"))
                        .inTransaction("t-1"))
                .query("count-after", () -> names().count().inTransaction("t-1"))
                .query("exists-after", () -> names().exists().inTransaction("t-1"));
    }

    private static void triples(Cases cases) {
        cases.query("node", () -> Triples.forNode(entity("p1")))
                .query("to-node", () -> Triples.toNode(entity("p1")))
                .query("predicate", () -> Triples.ofPredicate(field("tag")).from("urn:graph:a"))
                .query("node-predicate", () -> Triples.forNode(entity("p1")).withPredicate(field("tag")))
                .query("to-node-predicate", () -> Triples.toNode(entity("p1")).withPredicate(field("tag")))
                .query("graphs", () -> Triples.forNode(entity("p1")).from("urn:graph:b", "urn:graph:a", "urn:graph:b"))
                .query("everything", () -> Triples.forNode(entity("p1"))
                        .limit(10)
                        .from("urn:graph:a")
                        .withPredicate(field("tag")))
                .query("graph", () -> DraftGraph_.readContent("urn:graph:draft"))
                .query("graph-limit", () -> NamedGraph_.readContent("urn:graph:draft")
                        .limit(1001))
                .sent("exec", () -> Triples.forNode(entity("p1")))
                .sent("exists", () -> Triples.forNode(entity("p1")).limit(10).exists())
                .refused("relative", () -> Triples.forNode(Ref.of("p1")))
                .refused("limit-zero", () -> Triples.forNode(entity("p1")).limit(0))
                .doesNotCompile(
                        "limit-fraction",
                        "a limit is an int",
                        "Triples.forNode(Ref.of(\"urn:p1\")).limit(1.5)",
                        "possible lossy conversion from double to long")
                .refused("predicate-alone", () -> Triples.ofPredicate(field("tag")))
                .refused("graph-from", () -> DraftGraph_.readContent("urn:graph:draft")
                        .from("urn:graph:a"))
                .refused("empty-graphs", () -> Triples.forNode(entity("p1")).from());
    }

    private static void terms(Cases cases) {
        cases.query("objects", () -> TripleTerms.objects(field("A"), field("B")).from("urn:graph:a"))
                .query("objects-predicate", () -> TripleTerms.objects(field("A"), field("B"))
                        .withPredicate(field("topic"))
                        .from("urn:graph:a"))
                .query("predicates", () -> TripleTerms.predicates(field("a"), field("b"))
                        .from("urn:graph:a"))
                .query("objects-alone", () -> TripleTerms.objects(field("A"), field("B")))
                .query("objects-predicate-alone", () -> TripleTerms.objects(field("A"))
                        .withPredicate(field("topic")))
                .query("objects-none", () -> TripleTerms.objects(List.of()).from("urn:graph:a"))
                .query("predicates-none", () -> TripleTerms.predicates(List.of())
                        .from("urn:graph:a"))
                .query("predicates-to-node", () -> TripleTerms.predicates(field("a"), field("b"))
                        .toNode(entity("p1")))
                .refused("predicates-alone", () -> TripleTerms.predicates(field("a")))
                .query("predicates-node", () -> TripleTerms.predicates(field("a"), field("b"))
                        .forNode(entity("p1")))
                // There is no limit to drop: the answer has no more terms than the question.
                .query("limit-dropped", () -> TripleTerms.objects(field("A")).from("urn:graph:a"))
                .query("repeats", () -> TripleTerms.objects(field("A"), field("A"))
                        .from("urn:graph:a"))
                .sent("which-exist", () -> TripleTerms.objects(field("A")).from("urn:graph:a"))
                .sent("exists", () -> TripleTerms.objects(field("A")).from("urn:graph:a"))
                .doesNotCompile(
                        "two-lists",
                        "a terms read lists the terms of one place in a triple",
                        "TripleTerms.objects(Ref.of(\"urn:a\")).withPredicate(Ref.of(\"urn:b\"), Ref.of(\"urn:c\"))",
                        "method withPredicate in class TripleTerms cannot be applied to given types")
                .doesNotCompile(
                        "exec",
                        "reading triples and asking which terms occur are different types",
                        "(Triples) TripleTerms.objects(Ref.of(\"urn:a\"))",
                        "TripleTerms cannot be converted to Triples")
                .doesNotCompile(
                        "one-term",
                        "reading triples and asking which terms occur are different types",
                        "(TripleTerms) Triples.toNode(Ref.of(\"urn:a\"))",
                        "Triples cannot be converted to TripleTerms");
    }

    private static void graphs(Cases cases) {
        GraphContent one = GraphContent.turtle("<urn:a> <urn:b> 1 .");
        GraphContent gone = GraphContent.turtle("<urn:a> <urn:b> 2 .");
        PackageInfo notes = Article_.SHAPE.definition().packageInfo();
        PackageInfo inventory = Part_.SHAPE.definition().packageInfo();
        cases.query(
                        "create",
                        () -> OntologyGraph_.create(
                                "urn:graph:o", g -> g.packageName("@example/x").version("1.0.0")))
                .query("create-bare", () -> NamedGraph_.create("urn:graph:a"))
                .query(
                        "create-all-fields",
                        () -> OntologyGraph_.create("urn:graph:o", g -> g.packageName("@example/x")
                                .sources("https://example.org/a.ttl")
                                .attributedTo(entity("p1"))
                                .feedsHierarchy(true)
                                .packageHashes("h1", "h2")))
                .query("create-content", () -> DraftGraph_.create("urn:graph:d")
                        .withContent(GraphContent.turtle("<urn:a> <urn:b> \"c\" .")))
                .query("create-content-hash", () -> ShapesGraph_.create("urn:graph:s", g -> g.packageName("@example/x"))
                        .withContent(GraphContent.nTriples("<urn:a> <urn:b> \"c\" .\n"))
                        .withContentHash("abc"))
                .query("update", () -> OntologyGraph_.update("urn:graph:o", g -> g.version("1.1.0")))
                .query("update-replace", () -> OntologyGraph_.update("urn:graph:o", g -> g.version("1.1.0"))
                        .replaceContent(GraphContent.turtle("")))
                .query("update-patch", () -> OntologyGraph_.update("urn:graph:o", g -> g.version("1.1.0"))
                        .patchContent(GraphPatch.insert(one).andDelete(GraphContent.turtle("<urn:a> <urn:b> 2 .")))
                        .withContentHash("h"))
                .query("update-unset", () -> ComponentsGraph_.update("urn:graph:c", g -> g.attributedTo(null)))
                .query("replace", () -> DraftGraph_.replaceContent("urn:graph:d", one))
                .query("replace-text-first", () -> DraftGraph_.replaceContent("urn:graph:d", one.withTextFirst()))
                .sent("replace-text-first-sent", () -> DraftGraph_.replaceContent("urn:graph:d", one.withTextFirst()))
                .query(
                        "patch-text-first",
                        () -> DraftGraph_.patchContent("urn:graph:d", GraphPatch.insert(one.withTextFirst())))
                .query("replace-hash", () -> DraftGraph_.replaceContent("urn:graph:d", one)
                        .withContentHash("h"))
                .query("patch", () -> DraftGraph_.patchContent("urn:graph:d", GraphPatch.insert(one)))
                .query(
                        "patch-both",
                        () -> DraftGraph_.patchContent(
                                "urn:graph:d", GraphPatch.insert(one).andDelete(gone)))
                .query(
                        "patch-delete-first",
                        () -> DraftGraph_.patchContent(
                                "urn:graph:d", GraphPatch.delete(gone).andInsert(one)))
                .sent(
                        "patch-delete-first-sent",
                        () -> DraftGraph_.patchContent(
                                "urn:graph:d", GraphPatch.delete(gone).andInsert(one)))
                .query("patch-delete", () -> DraftGraph_.patchContent("urn:graph:d", GraphPatch.delete(gone)))
                .query("drop", () -> DraftGraph_.delete("urn:graph:d"))
                .query("own-name", () -> OntologyGraph_.create(notes.ontologyGraph(), g -> g.packageName(notes.name())))
                .query("shapes-name", () -> ShapesGraph_.delete(inventory.shapesGraph()))
                .query("records", () -> NamedGraph_.select(g -> fields(g.name(), g.contentHash, g.modified)))
                .sent("exec", () -> DraftGraph_.delete("urn:graph:d"))
                .refused("relative", () -> DraftGraph_.delete("d"))
                .refused("portable", () -> DraftGraph_.delete(Graphs.default_))
                .refused("registry", () -> NamedGraph_.update(Graphs.registry, g -> g))
                .doesNotCompile("upsert", GRAPH_ONLY, "DraftGraph_.upsert(g -> g)", "cannot find symbol")
                .doesNotCompile("delete-all", GRAPH_ONLY, "DraftGraph_.deleteAll()", "cannot find symbol")
                .doesNotCompile("delete-where", GRAPH_ONLY, "DraftGraph_.deleteWhere(g -> null)", "cannot find symbol");
    }
}
