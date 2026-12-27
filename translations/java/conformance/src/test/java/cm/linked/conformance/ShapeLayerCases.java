package cm.linked.conformance;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.Ref;
import cm.linked.fixtures.inventory.Crate_;
import cm.linked.fixtures.inventory.Part_;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Awake_;
import cm.linked.fixtures.notes.Blank_;
import cm.linked.fixtures.notes.Clash_;
import cm.linked.fixtures.notes.Entry_;
import cm.linked.fixtures.notes.HandBuilt;
import cm.linked.fixtures.notes.IndexCard_;
import cm.linked.fixtures.notes.NativeTypes_;
import cm.linked.fixtures.notes.Patterns_;
import cm.linked.fixtures.notes.PressReleaseShape_;
import cm.linked.fixtures.notes.Reopened_;
import cm.linked.fixtures.notes.Resealed_;
import cm.linked.fixtures.notes.Route_;
import cm.linked.fixtures.notes.Sealed_;
import cm.linked.fixtures.notes.Section_;
import cm.linked.fixtures.notes.SubTopic_;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.fixtures.notes.Trail_;
import cm.linked.fixtures.notes.Translated_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.fixtures.people.Pet_;
import cm.linked.graph.ComponentsGraph_;
import cm.linked.graph.DraftGraph_;
import cm.linked.graph.NamedGraph_;
import cm.linked.graph.OntologyGraph_;
import cm.linked.graph.OntologySync_;
import cm.linked.graph.ShapesGraph_;
import cm.linked.shacl.NodeShape_;
import cm.linked.shacl.PathList_;
import cm.linked.shacl.PathNode_;
import cm.linked.shacl.PropertyGroup_;
import cm.linked.shacl.PropertyShape_;
import cm.linked.shape.HashTexts;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.RdfListCell_;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.ShapeSource;
import cm.linked.shape.ShapeSync.OrphanScope;
import cm.linked.shape.ShapeTurtle;
import cm.linked.shape.Shape_;
import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.Term;
import java.time.Instant;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Listing shapes, writing them as Turtle, their hashes and storing them. */
final class ShapeLayerCases {

    private static final String NOTES = "@example/Field_Notes";
    private static final ShapeDefinition SPECIMEN = HandBuilt.SPECIMEN;

    /** Every fixture, in the order the cases register them. */
    private static final List<ShapeSource> FIXTURES = List.of(
            Person_.SHAPE,
            Employee_.SHAPE,
            Pet_.SHAPE,
            Dog_.SHAPE,
            Metric_.SHAPE,
            Topic_.SHAPE,
            Section_.SHAPE,
            Entry_.SHAPE,
            Article_.SHAPE,
            PressReleaseShape_.SHAPE,
            Route_.SHAPE,
            Part_.SHAPE,
            SubTopic_.SHAPE,
            IndexCard_.SHAPE,
            Trail_.SHAPE,
            SPECIMEN,
            Crate_.SHAPE);

    private static final ShapeRegistry SHAPES = new ShapeRegistry().register(FIXTURES.toArray(ShapeSource[]::new));
    private static final ShapeTurtle TURTLE = new ShapeTurtle();
    private static final ShapeTurtle FIELD = TURTLE.prefix("field", NS);

    private ShapeLayerCases() {}

    static Map<String, Object> entries() {
        ShapeLayer cases = new ShapeLayer();
        registry(cases);
        turtle(cases);
        hashes(cases);
        sync(cases);
        failures(cases);
        return cases.entries();
    }

    private static void registry(ShapeLayer cases) {
        ShapeDefinition article = Article_.SHAPE.definition();
        ShapeDefinition press = PressReleaseShape_.SHAPE.definition();
        cases.feature("registry.lookup")
                .result("all", SHAPES::all)
                .result(
                        "all-classes",
                        () -> SHAPES.all().stream().map(ShapeSource::definition).toList())
                .result("by-iri", () -> SHAPES.find(new PackageInfo(NOTES).shapeIri("Topic")))
                .result("class-by-iri", () -> SHAPES.find("https://linked.cm/shape/field-notes/PressRelease"))
                .result("by-reference", () -> SHAPES.find(Ref.of("https://acme.example.org/shape/acme-inventory/Part")))
                .result("unknown", () -> SHAPES.find("https://linked.cm/shape/field-notes/Nothing"));
        cases.feature("registry.inheritance")
                .result("super", press::superShapes)
                .result("super-one", () -> Topic_.SHAPE.definition().superShapes())
                .result("super-root", () -> Shape_.SHAPE.definition().superShapes())
                .result("sub", () -> SHAPES.subShapes(Entry_.SHAPE))
                .result("sub-direct", () -> List.of(SHAPES.subShapes(Person_.SHAPE), SHAPES.subShapes(Pet_.SHAPE)))
                .result("sub-none", () -> SHAPES.subShapes(Dog_.SHAPE))
                .result("sub-root", () -> SHAPES.subShapes(Shape_.SHAPE))
                .result(
                        "is-sub",
                        () -> List.of(
                                press.isSubShapeOf(Entry_.SHAPE),
                                press.isSubShapeOf(Article_.SHAPE),
                                Topic_.SHAPE.definition().isSubShapeOf(Shape_.SHAPE)))
                .result(
                        "is-not-sub",
                        () -> List.of(
                                Entry_.SHAPE.definition().isSubShapeOf(Entry_.SHAPE),
                                Entry_.SHAPE.definition().isSubShapeOf(Article_.SHAPE),
                                Topic_.SHAPE.definition().isSubShapeOf(SubTopic_.SHAPE)));
        cases.feature("registry.target-class")
                .result("own", article::targetClass)
                .result("inherited", () -> SubTopic_.SHAPE.definition().targetClass())
                .result(
                        "none",
                        () -> Arrays.asList(
                                Crate_.SHAPE.definition().targetClass(),
                                Shape_.SHAPE.definition().targetClass()))
                .result("one", () -> SHAPES.shapesForClass(NS + "Article"))
                .result("several", () -> SHAPES.shapesForClass(NS + "Trail"))
                .result("sub-shape-left-out", () -> SHAPES.shapesForClass(NS + "Topic"))
                .result("sub-shape-class", () -> SHAPES.shapesForClass(NS + "PressRelease"))
                .result("unknown", () -> SHAPES.shapesForClass(NS + "Nothing"));
        cases.feature("registry.properties")
                .result("own", press::properties)
                .result("all", press::allProperties)
                .result("unique", press::uniqueProperties)
                .result("unique-employee", () -> Employee_.SHAPE.definition().uniqueProperties())
                .result("root", () -> Shape_.SHAPE.definition().properties())
                .result(
                        "by-label",
                        () -> Arrays.asList(
                                article.findProperty("title"),
                                article.findProperty("code"),
                                article.findProperty("label"),
                                article.findProperty("nothing")))
                .result(
                        "by-label-own",
                        () -> Arrays.asList(article.findOwnProperty("title"), article.findOwnProperty("code")))
                .result(
                        "metamodel",
                        () -> List.of(
                                NodeShape_.SHAPE.definition().properties(),
                                PropertyShape_.SHAPE.definition().properties()));
        cases.feature("registry.packages")
                .result("names", SHAPES::packages)
                .result("shapes", () -> SHAPES.inPackage(NOTES))
                .result("base-uri", () -> SHAPES.inPackage("acme.inventory"))
                .result("core", () -> SHAPES.inPackage("@_linked/core"))
                .result("unknown", () -> SHAPES.inPackage("nothing"))
                .result("sub-shape", () -> SHAPES.inPackage(NOTES).contains(Section_.SHAPE.definition()));
    }

    private static void turtle(ShapeLayer cases) {
        cases.feature("turtle.shapes")
                .turtle("Person", () -> FIELD.write(Person_.SHAPE))
                .turtle("Employee", () -> FIELD.write(Employee_.SHAPE))
                .turtle("Pet", () -> FIELD.write(Pet_.SHAPE))
                .turtle("Dog", () -> FIELD.write(Dog_.SHAPE))
                .turtle("Metric", () -> FIELD.write(Metric_.SHAPE))
                .turtle("Topic", () -> FIELD.write(Topic_.SHAPE))
                .turtle("Section", () -> FIELD.write(Section_.SHAPE))
                .turtle("Entry", () -> FIELD.write(Entry_.SHAPE))
                .turtle("Article", () -> FIELD.write(Article_.SHAPE))
                .turtle("PressRelease", () -> FIELD.write(PressReleaseShape_.SHAPE))
                .turtle("Part", () -> FIELD.write(Part_.SHAPE))
                .turtle("SubTopic", () -> FIELD.write(SubTopic_.SHAPE))
                .turtle("IndexCard", () -> FIELD.write(IndexCard_.SHAPE))
                .turtle("Trail", () -> FIELD.write(Trail_.SHAPE))
                .turtle("Specimen", () -> FIELD.write(SPECIMEN))
                .turtle("Crate", () -> FIELD.write(Crate_.SHAPE))
                .turtle("Extended", () -> FIELD.write(HandBuilt.EXTENDED))
                .turtle("Patterns", () -> FIELD.write(Patterns_.SHAPE))
                .turtle("Sealed", () -> FIELD.write(Sealed_.SHAPE))
                .turtle("Resealed", () -> FIELD.write(Resealed_.SHAPE))
                .turtle("Reopened", () -> FIELD.write(Reopened_.SHAPE))
                .turtle("Awake", () -> FIELD.write(Awake_.SHAPE))
                .turtle("Blank", () -> FIELD.write(Blank_.SHAPE))
                .turtle("Translated", () -> FIELD.write(Translated_.SHAPE))
                .turtle("Sparse", () -> FIELD.write(HandBuilt.SPARSE));
        cases.feature("turtle.options")
                .turtle("no-prefixes", () -> TURTLE.write(Topic_.SHAPE))
                .turtle("several", () -> TURTLE.write(Topic_.SHAPE, Section_.SHAPE, Part_.SHAPE))
                .turtle("several-reversed", () -> TURTLE.write(Part_.SHAPE, Section_.SHAPE, Topic_.SHAPE))
                .turtle("repeated", () -> TURTLE.write(Topic_.SHAPE, Topic_.SHAPE))
                .turtle("blank-nodes", () -> TURTLE.write(Trail_.SHAPE, SubTopic_.SHAPE))
                .turtle("none", () -> TURTLE.write())
                .turtle("longest", () -> TURTLE.prefix("e", "https://example.org/")
                        .prefix("field", "https://example.org/field/")
                        .prefix("topic", "https://example.org/field/Top")
                        .write(Topic_.SHAPE))
                .turtle(
                        "same-namespace",
                        () -> TURTLE.prefix("z", NS).prefix("f", NS).write(Topic_.SHAPE))
                .turtle("fixed-again", () -> TURTLE.prefix("sh", "http://www.w3.org/ns/shacl#")
                        .write())
                .turtle("own-namespace", () -> TURTLE.ownNamespace("https://linked.cm/shape/field-notes/")
                        .write(Section_.SHAPE))
                .turtle("fixed-prefix", () -> TURTLE.prefix("sh", "https://example.org/")
                        .write())
                .turtle("prefix-name", () -> TURTLE.prefix("1st", "https://example.org/")
                        .write())
                .turtle("prefix-namespace", () -> TURTLE.prefix("e", "example").write())
                .turtle("own-namespace-relative", () -> TURTLE.ownNamespace("/shape/")
                        .write())
                .doesNotCompile(
                        "no-id",
                        "a shape cannot be built without a package and a name, which make its IRI",
                        "new ShapeTurtle().write(ShapeDefinition.builder().build())",
                        "cannot be applied to given types")
                .turtle("negated-path", () -> TURTLE.write(Route_.SHAPE))
                .turtle(
                        "invalid-metadata",
                        () -> TURTLE.write(shape("S")
                                .property(PropertyDefinition.literal("a")
                                        .path("urn:p")
                                        .displayRank(2.5))
                                .build()))
                .turtle("unsafe-iri", () -> TURTLE.write(shape("a b").build()));
        cases.feature("turtle.single-owner")
                .maybeTurtle("one", () -> FIELD.writeSingleOwnerConstraints(Section_.SHAPE))
                .maybeTurtle("lists", () -> FIELD.writeSingleOwnerConstraints(Article_.SHAPE))
                .maybeTurtle(
                        "several",
                        () -> TURTLE.writeSingleOwnerConstraints(Article_.SHAPE, Topic_.SHAPE, Section_.SHAPE))
                .maybeTurtle("nothing-owned", () -> TURTLE.writeSingleOwnerConstraints(Topic_.SHAPE))
                .maybeTurtle("no-target-class", () -> TURTLE.writeSingleOwnerConstraints(Crate_.SHAPE))
                .maybeTurtle("complex-path", () -> TURTLE.writeSingleOwnerConstraints(Trail_.SHAPE));
        cases.feature("turtle.packages")
                .maybeTurtle("core", () -> TURTLE.writePackage("@_linked/core", SHAPES))
                .maybeTurtle(
                        "package",
                        () -> FIELD.writePackage(
                                NOTES,
                                new ShapeRegistry()
                                        .register(FIXTURES.stream()
                                                .filter(shape -> shape != Route_.SHAPE)
                                                .toArray(ShapeSource[]::new))))
                .maybeTurtle("base-uri", () -> TURTLE.writePackage("acme.inventory", SHAPES))
                .maybeTurtle("unknown", () -> TURTLE.writePackage("nothing", SHAPES))
                .maybeTurtle("negated-path", () -> TURTLE.writePackage(NOTES, SHAPES));
    }

    private static ShapeDefinition.Builder shape(String name) {
        return ShapeDefinition.builder(new PackageInfo("@example/odd"), name).parent(Shape_.SHAPE.definition());
    }

    private static void hashes(ShapeLayer cases) {
        cases.feature("shape-hash.values")
                .hash("empty", () -> hash(Map.of()))
                .hash("strings", () -> hash(Map.of("name", text("a \"b\"\n\\ é ☕ 🎉 \u2028 \u0001"))))
                .hash(
                        "numbers",
                        () -> hash(Map.of(
                                "a",
                                value(0),
                                "b",
                                value(-0.0),
                                "c",
                                value(1.5),
                                "d",
                                value(1e21),
                                "e",
                                value(1e-7),
                                "f",
                                value(-3),
                                "g",
                                value(100))))
                .hash("booleans", () -> hash(Map.of("closed", value(true), "deactivated", value(false))))
                .hash("dates", () -> hash(Map.of("defaultValue", value(Instant.parse("2024-02-29T10:00:00Z")))))
                .hash(
                        "nothing",
                        () -> hash(Map.of("a", new Data.Unset(), "c", items(new Data.Unset(), new Data.Unset()))))
                .hash(
                        "keys",
                        () -> hash(Map.of(
                                "b", value(1), "a", value(1), "B", value(1), "_", value(1), "ab", value(1), "\uffee",
                                value(1), "🎉", value(1))))
                .hash(
                        "sets",
                        () -> hash(Map.of(
                                "message", items(text("b"), text("a"), text("b")),
                                "targetSubjectsOf", items(node("x:2"), node("x:1")),
                                "mixed", items(value(10), value(9), text("9"), value(true)))))
                .hash(
                        "ordered",
                        () -> hash(Map.of(
                                "ignoredProperties", items(node("x:2"), node("x:1")),
                                "properties",
                                        items(new Data.Description(
                                                "x:p",
                                                null,
                                                Map.of("in", items(text("b"), text("a"), text("b"), value(1))))))))
                .hash(
                        "shapes",
                        () -> hash(Map.of(
                                "path",
                                new Data.Description(
                                        null, PathNode_.SHAPE.definition(), Map.of("inversePath", node("x:p"))))))
                .hash(
                        "cells",
                        () -> hash(Map.of(
                                "andShapes",
                                cell(
                                        "x:s.and.0",
                                        "x:2",
                                        cell("x:s.and.1", "x:1", node(cm.linked.query.RdfList.NIL.id()))))));
        cases.feature("shape-hash.shapes")
                .hash("Topic", Topic_.SHAPE)
                .hash("Section", Section_.SHAPE)
                .hash("Entry", Entry_.SHAPE)
                .hash("Article", Article_.SHAPE)
                .hash("PressRelease", PressReleaseShape_.SHAPE)
                .hash("Part", Part_.SHAPE)
                .hash("SubTopic", SubTopic_.SHAPE)
                .hash("IndexCard", IndexCard_.SHAPE)
                .hash("Trail", Trail_.SHAPE)
                .hash("Specimen", SPECIMEN)
                .hash("Crate", Crate_.SHAPE)
                .hash("Extended", HandBuilt.EXTENDED)
                .hash("Patterns", Patterns_.SHAPE)
                .hash("Sealed", Sealed_.SHAPE)
                .hash("Resealed", Resealed_.SHAPE)
                .hash("Reopened", Reopened_.SHAPE)
                .hash("Awake", Awake_.SHAPE)
                .hash("NativeTypes", NativeTypes_.SHAPE)
                .hash("Blank", Blank_.SHAPE)
                .hash("Translated", Translated_.SHAPE)
                .hash("Sparse", HandBuilt.SPARSE)
                .hash("core-Shape", Shape_.SHAPE)
                .hash("core-NodeShape", NodeShape_.SHAPE)
                .hash("core-PropertyShape", PropertyShape_.SHAPE)
                .hash("core-List", RdfListCell_.SHAPE)
                .hash("core-PathNode", PathNode_.SHAPE)
                .hash("core-PathList", PathList_.SHAPE)
                .hash("core-PropertyGroup", PropertyGroup_.SHAPE)
                .hash("core-OntologySync", OntologySync_.SHAPE)
                .hash("core-NamedGraph", NamedGraph_.SHAPE)
                .hash("core-OntologyGraph", OntologyGraph_.SHAPE)
                .hash("core-ShapesGraph", ShapesGraph_.SHAPE)
                .hash("core-ComponentsGraph", ComponentsGraph_.SHAPE)
                .hash("core-DraftGraph", DraftGraph_.SHAPE);
    }

    private static String[] hash(Map<String, Data> data) {
        return HashTexts.of("https://example.org/T", new Data.Description(null, null, data));
    }

    private static Data value(Object value) {
        return new Data.Single(new Term.Value(value));
    }

    private static Data text(String text) {
        return value(text);
    }

    private static Data node(String iri) {
        return new Data.Single(new Term.Node(iri));
    }

    private static Data items(Data... items) {
        return new Data.Items(List.of(items));
    }

    private static Data cell(String iri, String first, Data rest) {
        Map<String, Data> properties = new LinkedHashMap<>();
        properties.put("first", node(first));
        properties.put("rest", rest);
        return new Data.Description(iri, RdfListCell_.SHAPE.definition(), properties);
    }

    private static void sync(ShapeLayer cases) {
        cases.feature("shape-sync.data");
        Map<String, ShapeSource> stored = new LinkedHashMap<>();
        stored.put("Topic", Topic_.SHAPE);
        stored.put("Section", Section_.SHAPE);
        stored.put("Entry", Entry_.SHAPE);
        stored.put("Article", Article_.SHAPE);
        stored.put("PressRelease", PressReleaseShape_.SHAPE);
        stored.put("Part", Part_.SHAPE);
        stored.put("SubTopic", SubTopic_.SHAPE);
        stored.put("IndexCard", IndexCard_.SHAPE);
        stored.put("Trail", Trail_.SHAPE);
        stored.put("Specimen", SPECIMEN);
        stored.put("Crate", Crate_.SHAPE);
        stored.forEach((name, shape) ->
                cases.sync(name, List.of(shape), sync -> List.of(sync.forced().one(shape))));

        cases.feature("shape-sync.one")
                .sync("new", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("by-iri", FIXTURES, sync -> List.of(sync.one("https://linked.cm/shape/field-notes/Topic")))
                .sync("unchanged", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("changed", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("no-hash", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("no-answer", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("other-rows", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("force", FIXTURES, sync -> List.of(sync.forced().one(Topic_.SHAPE)));

        List<ShapeSource> two = List.of(Topic_.SHAPE, Section_.SHAPE);
        List<ShapeSource> topic = List.of(Topic_.SHAPE);
        cases.feature("shape-sync.all")
                .sync("empty-store", two, sync -> sync.all())
                .sync("unchanged", two, sync -> sync.all())
                .sync("one-changed", two, sync -> sync.all())
                .sync("order", List.of(Section_.SHAPE, SubTopic_.SHAPE, Part_.SHAPE, Topic_.SHAPE), sync -> sync.all())
                .sync("core-package", List.of(Person_.SHAPE, Topic_.SHAPE), sync -> sync.all())
                .sync("orphan-left", topic, sync -> sync.all())
                .sync("force", List.of(Part_.SHAPE), sync -> sync.forced().all());
        cases.feature("shape-sync.orphans")
                .sync("all", two, sync -> sync.orphans(OrphanScope.ALL).all())
                .sync("owned", List.of(Topic_.SHAPE, Part_.SHAPE), sync -> sync.orphans(OrphanScope.OWNED_NAMESPACES)
                        .all())
                .sync("owned-built-in-only", List.of(), sync -> sync.orphans(OrphanScope.OWNED_NAMESPACES)
                        .all())
                .sync("none", topic, sync -> sync.orphans(OrphanScope.NONE).all())
                .sync("after-writes", topic, sync -> sync.orphans(OrphanScope.ALL)
                        .all())
                .sync("force", topic, sync -> sync.orphans(OrphanScope.ALL)
                        .forced()
                        .all());
    }

    private static void failures(ShapeLayer cases) {
        List<ShapeSource> clash = List.of(Section_.SHAPE, Clash_.SHAPE);
        cases.feature("shape-sync.failures")
                .sync("unknown-iri", FIXTURES, sync -> List.of(sync.one("https://linked.cm/shape/field-notes/Nothing")))
                .doesNotCompile(
                        "no-shape",
                        "only generated models and definitions are shapes",
                        "ShapeSync.to((cm.linked.storage.Dataset) null).one(Object.class)",
                        "no suitable method found for one")
                .sync("core-package", FIXTURES, sync -> List.of(sync.one(Person_.SHAPE)))
                .sync("built-in", FIXTURES, sync -> List.of(sync.one(Shape_.SHAPE)))
                .sync("generated-iri", clash, sync -> List.of(sync.one(Section_.SHAPE)))
                .sync("generated-iri-all", clash, sync -> sync.all())
                .sync("negated-path", FIXTURES, sync -> List.of(sync.one(Route_.SHAPE)))
                .sync("negated-path-all", List.of(Topic_.SHAPE, Route_.SHAPE), sync -> sync.all())
                .sync("negated-path-force", List.of(Route_.SHAPE), sync -> sync.forced()
                        .all())
                .sync("read-fails", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("read-fails-all", List.of(Topic_.SHAPE), sync -> sync.all())
                .sync("delete-fails", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("create-fails", FIXTURES, sync -> List.of(sync.one(Topic_.SHAPE)))
                .sync("one-task-fails", List.of(Topic_.SHAPE, Crate_.SHAPE, Part_.SHAPE), sync -> sync.all());
    }
}
