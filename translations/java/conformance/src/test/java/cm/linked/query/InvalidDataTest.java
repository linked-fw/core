package cm.linked.query;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Section_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import java.util.Arrays;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;

/** What is said about data that does not fit its shape. */
class InvalidDataTest {

    /** What is wrong is said when the write is used, so that a transaction hears of it. */
    private static InvalidDataException refusal(Supplier<Mutation<?>> write) {
        Mutation<?> made = write.get();
        return assertThrows(InvalidDataException.class, made::toJson);
    }

    @Test
    void namesEveryProblemWhereItIs() {
        InvalidDataException refusal = refusal(() -> Article_.create(
                a -> a.code("NL-1").rating(9).sections(s -> s.position(1).subsections(t -> t.position(2)))));
        assertEquals(
                List.of("rating", "sections.heading", "sections.subsections.heading", "title"),
                refusal.problems().stream()
                        .map(InvalidDataException.Problem::property)
                        .sorted()
                        .toList());
        assertTrue(refusal.getMessage().contains("Article"), refusal::getMessage);
        assertTrue(refusal.getMessage().contains("'rating' must be at most 5; got 9"), refusal::getMessage);
    }

    @Test
    void refusesNothingInACollection() {
        String message = assertThrows(
                        IllegalArgumentException.class, () -> Person_.data().nickNames(Arrays.asList("a", null)))
                .getMessage();
        assertTrue(message.contains("nickNames"), message);
    }

    @Test
    void refusesANodeOfAnotherShape() {
        String message = refusal(
                        () -> Person_.create(p -> p.bestFriend(Dog_.data().guardDogLevel(1))))
                .getMessage();
        assertTrue(message.contains("takes nodes of Person; Dog does not extend it"), message);
    }

    @Test
    void refusesNumbersThatWouldChange() {
        String message = assertThrows(
                        IllegalArgumentException.class,
                        () -> Metric_.create(m -> m.views(9007199254740993L)).toJson())
                .getMessage();
        assertTrue(message.contains("9007199254740993") && message.contains("views"), message);
    }

    @Test
    void doesNotClearWhatIsRequired() {
        String message = refusal(
                        () -> Section_.update(s -> s.heading((String) null)).forId("urn:s"))
                .getMessage();
        assertTrue(message.contains("'heading' is required and cannot be cleared"), message);
        for (Supplier<Mutation<?>> write : List.<Supplier<Mutation<?>>>of(
                () -> Section_.update(s -> s.unsetHeading()).forId("urn:s"),
                () -> Section_.update(s -> s.unset("heading")).forId("urn:s"),
                () -> Section_.create(s -> s.unsetHeading()),
                () -> Section_.upsert(s -> s.unsetHeading()).forId("urn:s"))) {
            assertEquals(message, refusal(write).getMessage());
        }
        assertTrue(message.contains("forceUnset(\"heading\")"), message);
        String forced = Section_.update(s -> s.forceUnset("heading"))
                .forId(Ref.of("urn:s"))
                .toJson();
        assertTrue(forced.contains("\"heading\":{\"@unset\":true}"), forced);
    }

    /** A float is written with its own digits, not those of the double next to it. */
    @Test
    void comparesTheNumberThatIsWritten() {
        ShapeDefinition box = ShapeDefinition.builder(new PackageInfo("@acme/data"), "Box")
                .property(PropertyDefinition.literal("low")
                        .path("https://acme.example/low")
                        .minInclusive(0.1))
                .property(PropertyDefinition.literal("high")
                        .path("https://acme.example/high")
                        .maxInclusive(0.3)
                        .minExclusive(0.1))
                .build();
        ShapeRegistry.global().register(box);
        ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> boxes = DynamicShape.of(box.id());
        assertEquals(
                boxes.create(b -> b.set("low", 0.1).set("high", 0.3)).toJson(),
                boxes.create(b -> b.set("low", 0.1f).set("high", 0.3f)).toJson());
        assertTrue(refusal(() -> boxes.create(b -> b.set("high", 0.1f)))
                .getMessage()
                .contains("must be greater than 0.1; got 0.1"));
    }

    /** As the core does: JSON has an escape for it. */
    @Test
    void escapesHalfACharacter() {
        String json = Person_.create(p -> p.name("a\ud83d")).toJson();
        assertTrue(json.contains("\"a\\ud83d\""), json);
    }
}
