package cm.linked.conformance;

import cm.linked.fixtures.inventory.Part_;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.PressReleaseShape_;

/** The {@code shape.*} features: declarations. The annotation processor refuses the wrong ones. */
final class ShapeCases {

    private ShapeCases() {}

    /** An interface that extends a shape and declares one property. */
    private static String shape(String parent, String property) {
        return "@LinkedShape interface Wrong extends " + parent + " { " + property + " }";
    }

    static void define(Cases cases) {
        cases.feature("shape.iri")
                .query("package", () -> Article_.select())
                .query("own-root", () -> Part_.select())
                .query("explicit-name", () -> PressReleaseShape_.select());

        String narrower = "a sub-shape can only narrow what it inherits";
        cases.feature("shape.inheritance")
                .doesNotCompile(
                        "lower-min",
                        narrower,
                        shape("Section", "@Property(path = NS + \"heading\", minCount = 0) String heading();"),
                        "minCount cannot be lowered (1 -> 0)")
                .doesNotCompile(
                        "higher-max",
                        narrower,
                        shape("Person", "@Property(path = PROPS + \"name\", maxCount = 2) String name();"),
                        "maxCount = 2 there are more values: declare a Set")
                .doesNotCompile(
                        "other-datatype",
                        narrower,
                        shape(
                                "Section",
                                "@Property(path = NS + \"position\", datatype = XSD.DECIMAL) Integer position();"),
                        "the datatype cannot change")
                .doesNotCompile(
                        "other-path",
                        narrower,
                        shape("Section", "@Property(path = NS + \"otherHeading\") String heading();"),
                        "path cannot change")
                .doesNotCompile(
                        "other-shape",
                        narrower,
                        shape("Person", "@Property(path = PROPS + \"bestFriend\") Pet bestFriend();"),
                        "is not https://linked.cm/shape/core/Person or a shape that extends it")
                .doesNotCompile(
                        "wider-kind",
                        narrower,
                        shape(
                                "Person",
                                "@Property(path = PROPS + \"name\", nodeKind = {NodeKind.IRI, NodeKind.LITERAL})"
                                        + " String name();"),
                        "nodeKind cannot be widened")
                .doesNotCompile(
                        "not-owned",
                        narrower,
                        shape(
                                "Section",
                                "@Property(path = NS + \"subsection\", owned = false) Set<Section> subsections();"),
                        "The inherited property owns its values")
                .doesNotCompile(
                        "list",
                        narrower,
                        shape("Person", "@Property(path = PROPS + \"nickName\") List<String> nickNames();"),
                        "a property that is not a list cannot become one")
                .doesNotCompile(
                        "deactivate",
                        narrower,
                        shape("Person", "@Property(path = PROPS + \"hobby\", deactivated = true) String hobby();"),
                        "cannot be deactivated")
                .doesNotCompile(
                        "same-path",
                        "a property is redeclared under its own label",
                        shape("Person", "@Property(path = PROPS + \"hobby\") String pastime();"),
                        "already that of the inherited property 'hobby'");

        cases.feature("shape.labels")
                .doesNotCompile(
                        "dollar",
                        "labels with $ are facts about a node",
                        shape("Shape", "@Property(path = NS + \"x5\", label = \"$price\") String price();"),
                        "$price")
                .doesNotCompile(
                        "and",
                        "and, or and not combine conditions",
                        shape("Shape", "@Property(path = NS + \"x6\") String and();"),
                        "'and'");

        String list = "a list says what its members are, and nothing else";
        cases.feature("shape.lists")
                .doesNotCompile(
                        "with-shape",
                        list,
                        shape("Shape", "@Property(path = NS + \"x1\") List<Person> items();"),
                        "members of a list have no shape")
                .doesNotCompile(
                        "with-datatype",
                        list,
                        shape("Shape", "@Property(path = NS + \"x2\", datatype = XSD.STRING) List<String> items();"),
                        "datatype")
                .doesNotCompile(
                        "with-max-count",
                        list,
                        shape("Shape", "@Property(path = NS + \"x3\", maxCount = 3) List<String> items();"),
                        "maxCount")
                .doesNotCompile(
                        "with-node-kind",
                        list,
                        shape("Shape", "@Property(path = NS + \"x4\", nodeKind = NodeKind.IRI) List<Shape> items();"),
                        "nodeKind");

        cases.feature("shape.owned-refusals")
                .doesNotCompile(
                        "without-shape",
                        "ownership follows the shape of the value",
                        shape("Shape", "@Property(path = NS + \"x7\", owned = true) Set<Shape> parts();"),
                        "owns its values, so it needs their shape");

        cases.feature("shape.paths")
                .doesNotCompile(
                        "empty-step",
                        "the processor reads property paths",
                        shape("Shape", "@Property(path = \"field:a/not an iri\") String bad();"),
                        "Invalid step \"not\"")
                .doesNotCompile(
                        "no-iri",
                        "the processor reads property paths",
                        shape("Shape", "@Property(path = \"<not an iri>\") String bad();"),
                        "Invalid step \"not an iri\"")
                .doesNotCompile(
                        "unclosed",
                        "the processor reads property paths",
                        shape("Shape", "@Property(path = \"(field:a/field:b\") String bad();"),
                        "expected ')'");
    }
}
