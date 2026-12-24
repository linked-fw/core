package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;
import static cm.linked.fixtures.notes.Field.field;

import cm.linked.ontology.Xsd;
import cm.linked.shape.NodeKind;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.Shape_;
import java.time.LocalDate;

/** Shapes built by hand, with what an annotation cannot say. */
public final class HandBuilt {

    private static final PackageInfo NOTES = new PackageInfo("@example/Field_Notes");
    private static final String SHACL = "http://www.w3.org/ns/shacl#";

    /** Its {@code mark} allows values of several kinds. */
    public static final ShapeDefinition SPECIMEN = ShapeDefinition.builder(NOTES, "Specimen")
            .parent(Shape_.SHAPE.definition())
            .targetClass(NS + "Specimen")
            .description("Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉")
            .property(PropertyDefinition.literal("amount")
                    .path(NS + "amount")
                    .datatype(Xsd.decimal)
                    .minInclusive(-0.5)
                    .maxExclusive(1e21)
                    .defaultValue(1e-7))
            .property(PropertyDefinition.literal("levels")
                    .path(NS + "level")
                    .datatype(Xsd.integer)
                    .in(3, 1, 2.5)
                    .hasValue(3))
            .property(PropertyDefinition.literal("active")
                    .path(NS + "active")
                    .datatype(Xsd.boolean_)
                    .defaultValue(false)
                    .hasValue(true)
                    .maxCount(1))
            .property(PropertyDefinition.literal("seenOn")
                    .path(NS + "seenOn")
                    .datatype(Xsd.date)
                    .defaultValue(LocalDate.of(2024, 2, 29))
                    .maxCount(1))
            .property(PropertyDefinition.literal("opensAt")
                    .path(NS + "opensAt")
                    .datatype(Xsd.time)
                    .defaultValue("09:30:00")
                    .maxCount(1))
            .property(PropertyDefinition.literal("marks").path(NS + "mark").in("b", "a", "b", "", field("Mark"), true))
            .property(PropertyDefinition.literal("code")
                    .path(NS + "code")
                    .pattern("^\\d+\\/\"[\\\\w]\"$", "")
                    .order(0)
                    .displayRank(2)
                    .displayHidden(false))
            .property(PropertyDefinition.relation("habitats")
                    .path(NS + "habitat")
                    .nodeKind(NodeKind.BLANK_NODE)
                    .valueClass(NS + "Habitat")
                    .minCount(0))
            .property(PropertyDefinition.relation("awkward")
                    .path("<" + NS + "a/b>")
                    .hasValue(field("ends-with."))
                    .defaultValue(field("")))
            .build();

    /** It has everything that no annotation sets. */
    public static final ShapeDefinition EXTENDED = ShapeDefinition.builder(NOTES, "Extended")
            .parent(Entry_.SHAPE.definition())
            .targetClass(NS + "Extended")
            .dependent()
            .sharedTargetClass()
            .closed(false)
            .displayName("Extended entry")
            .targetSubjectsOf(NS + "extends", NS + "code")
            .deactivated(false)
            .message("Not an extended entry", "Zie de \"regels\"")
            .severity(SHACL + "Warning")
            .andShapes(id(Topic_.SHAPE), id(Entry_.SHAPE))
            .xoneShapes(id(Section_.SHAPE))
            .notShape(id(Route_.SHAPE))
            .property(PropertyDefinition.literal("summary")
                    .path(NS + "summary")
                    .minCount(0)
                    .languageIn("nl", "en-GB")
                    .uniqueLang(true)
                    .flags("i")
                    .pattern("^\\S", "i")
                    .deactivated(true)
                    .message("No summary")
                    .severity(SHACL + "Info")
                    .qualifiedMinCount(1)
                    .valueProperties(id(Entry_.SHAPE) + ".code"))
            .property(PropertyDefinition.untyped("nothing")
                    .path(NS + "nothing")
                    .languageIn()
                    .in())
            .build();

    /** Empty texts, empty lists, false marks and noughts. */
    public static final ShapeDefinition SPARSE = ShapeDefinition.builder(NOTES, "Sparse")
            .parent(Shape_.SHAPE.definition())
            .description("")
            .targetClass(NS + "Sparse")
            .closed(false)
            .ignoredProperties()
            .displayName("")
            .targetSubjectsOf()
            .deactivated(false)
            .message()
            .andShapes()
            .xoneShapes()
            .property(PropertyDefinition.untyped("texts")
                    .path(NS + "texts")
                    .name("")
                    .description("")
                    .defaultValue("")
                    .hasValue("")
                    .pattern("", "")
                    .flags("")
                    .in("")
                    .languageIn("")
                    .message(""))
            .property(PropertyDefinition.untyped("lists")
                    .path(NS + "lists")
                    .in()
                    .languageIn()
                    .message()
                    .valueProperties())
            .property(PropertyDefinition.untyped("marks")
                    .path(NS + "marks")
                    .displayHidden(false)
                    .uniqueLang(false)
                    .deactivated(false)
                    .defaultValue(false)
                    .hasValue(false))
            .property(PropertyDefinition.untyped("counts")
                    .path(NS + "counts")
                    .minCount(0)
                    .maxCount(0)
                    .order(0)
                    .displayRank(0)
                    .minLength(0)
                    .maxLength(0)
                    .minInclusive(0)
                    .maxInclusive(0)
                    .qualifiedMinCount(0)
                    .defaultValue(0))
            .build();

    private HandBuilt() {}

    private static String id(cm.linked.shape.ShapeSource shape) {
        return shape.definition().id();
    }
}
