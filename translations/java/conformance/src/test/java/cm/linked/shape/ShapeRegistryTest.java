package cm.linked.shape;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.fixtures.people.Person_;
import cm.linked.query.DynamicShape;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Shapes that are found, and shapes that are built by hand. */
class ShapeRegistryTest {

    private static final PackageInfo ACME = new PackageInfo("@acme/registry");

    private static ShapeDefinition.Builder shape(String name) {
        return ShapeDefinition.builder(ACME, name).parent(Shape_.SHAPE.definition());
    }

    @Test
    void findsGeneratedShapesBeforeTheyAreUsed() {
        assertTrue(ShapeRegistry.global()
                .find("https://linked.cm/shape/core/Person")
                .isPresent());
        assertSame(
                Person_.SHAPE.definition(),
                ShapeRegistry.global()
                        .find("https://linked.cm/shape/core/Person")
                        .orElseThrow());
        assertFalse(ShapeRegistry.global()
                .find("https://linked.cm/shape/core/Nobody")
                .isPresent());
    }

    @Test
    void takesShapesBuiltByHand() {
        ShapeDefinition box = shape("Box")
                .targetClass("https://acme.example/Box")
                .property(PropertyDefinition.literal("size")
                        .path("https://acme.example/size")
                        .datatype("http://www.w3.org/2001/XMLSchema#integer")
                        .maxCount(1))
                .build();
        ShapeRegistry.global().register(box);
        assertSame(
                box,
                ShapeRegistry.global()
                        .shapesForClass("https://acme.example/Box")
                        .get(0));
        assertEquals(
                "{\"v\":\"1.10\",\"shape\":\"https://linked.cm/shape/registry/Box\",\"op\":\"create\",\"data\":{\"size\":3}}"
                        .length(),
                DynamicShape.of(box.id()).create(b -> b.set("size", 3)).toJson().length());
    }

    @Test
    void refusesWhatTheProcessorRefuses() {
        ShapeException refusal = assertThrows(ShapeException.class, () -> ShapeDefinition.builder(ACME, "Loud")
                .parent(Person_.SHAPE.definition())
                .property(PropertyDefinition.literal("name")
                        .path("https://example.org/props/name")
                        .maxCount(2))
                .build());
        assertEquals("name", refusal.label());
        assertTrue(refusal.getMessage().contains("maxCount cannot be increased (1 -> 2)"), refusal::getMessage);
    }

    @Test
    void namesTheLabelsWhenOneIsUnknown() {
        String message = assertThrows(
                        IllegalArgumentException.class,
                        () -> Person_.SHAPE.definition().property("nme"))
                .getMessage();
        assertTrue(message.contains("nme") && message.contains("Person") && message.contains("name"), message);
    }

    /** The order decides what a select of all fields asks for, and in what order a shape is stored. */
    @Test
    void keepsADisallowedPropertyWhereItIsDeclared() {
        ShapeDefinition old = shape("Old")
                .property(PropertyDefinition.literal("a")
                        .path("https://acme.example/a")
                        .maxCount(3))
                .build();
        ShapeDefinition young = ShapeDefinition.builder(ACME, "Young")
                .parent(old)
                .property(PropertyDefinition.literal("b").path("https://acme.example/b"))
                .disallow("a")
                .property(PropertyDefinition.literal("c").path("https://acme.example/c"))
                .build();
        assertEquals(List.of("b", "a", "c"), young.labels().subList(0, 3));
    }
}
