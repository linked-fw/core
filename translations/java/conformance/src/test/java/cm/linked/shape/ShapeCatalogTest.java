package cm.linked.shape;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.DynamicShape;
import cm.linked.query.InvalidDataException;
import cm.linked.query.Row;
import cm.linked.storage.LinkedStorage;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;

/** What the contract has no cases for: what is refused, who sees a scope, and the checks of values. */
class ShapeCatalogTest {

    private static final String TASK = "https://example.org/shape/Task";
    private static final ShapeCatalog MAIN =
            catalog(task("{\"label\":\"title\",\"path\":{\"id\":\"https://example.org/title\"},\"maxCount\":1,"
                    + "\"minCount\":1,\"maxLength\":5,\"pattern\":\"^[a-z]+$\",\"patternFlags\":\"i\"}"));

    private static ShapeCatalog catalog(String... shapes) {
        return ShapeCatalog.fromJson("main", "[" + String.join(",", shapes) + "]");
    }

    private static String task(String properties) {
        return "{\"id\":\"" + TASK + "\",\"label\":\"Task\",\"propertyShapes\":[" + properties + "]}";
    }

    private static String refused(String... shapes) {
        return assertThrows(IllegalArgumentException.class, () -> catalog(shapes))
                .getMessage();
    }

    @Test
    void checksTheValuesOfACreate() {
        assertEquals(
                "{\"v\":\"" + cm.linked.Contract.WIRE_VERSION + "\",\"op\":\"create\",\"shape\":\"" + TASK
                        + "\",\"data\":{\"title\":\"Abc\"}}",
                MAIN.shape(TASK).create(t -> t.set("title", "Abc")).toJson());
        assertThrows(
                InvalidDataException.class,
                () -> MAIN.shape(TASK).create(t -> t.set("title", "abcdef")).toJson());
        assertThrows(
                InvalidDataException.class,
                () -> MAIN.shape(TASK).create(t -> t.set("title", "a1")).toJson());
        assertThrows(
                InvalidDataException.class,
                () -> MAIN.shape(TASK).create(t -> t).toJson());
    }

    @Test
    void refusesWhatItCannotRead() {
        assertThrows(IllegalArgumentException.class, () -> ShapeCatalog.fromJson("main", "[{"));
        assertThrows(IllegalArgumentException.class, () -> ShapeCatalog.fromJson("main", "{}"));
        assertThrows(IllegalArgumentException.class, () -> ShapeCatalog.fromJson("main", "[".repeat(100_000)));
        assertEquals("The 'id' of a shape of the catalog is missing.", refused("{}"));
        assertEquals(
                "The 'colour' of " + TASK + " is not known to this library.",
                refused("{\"id\":\"" + TASK + "\",\"colour\":1}"));
        assertEquals("The 'path' of 'a' of " + TASK + " is missing.", refused(task("{\"label\":\"a\"}")));
        assertEquals(
                "The 'path' of 'a' of " + TASK + " is no property path.",
                refused(task("{\"label\":\"a\",\"path\":{\"seq\":[]}}")));
        assertTrue(refused(task("{\"label\":\"a\",\"path\":\"ex:a\",\"minCount\":-1}"))
                .contains("whole number"));
        assertTrue(refused(task("{\"label\":\"a\",\"path\":\"ex:a\",\"in\":[[1]]}"))
                .contains("no text, number"));
        assertTrue(refused(task("{\"label\":\"a\",\"path\":\"ex:a\"},{\"label\":\"a\",\"path\":\"ex:b\"}"))
                .contains("two properties 'a'"));
        assertTrue(
                refused(task("{\"label\":\"a\",\"path\":\"ex:a\",\"valueShape\":{\"id\":\"https://example.org/B\"}}"))
                        .contains("not in the catalog 'main'"));
        assertTrue(refused("{\"id\":\"" + TASK + "\",\"extends\":{\"id\":\"" + TASK + "\"}}")
                .contains("extends itself"));
        assertTrue(refused("{\"id\":\"" + TASK + "\",\"extends\":{\"id\":\"https://example.org/B\"}}")
                .contains("not in the catalog"));
    }

    @Test
    void readsEveryFormOfPath() {
        String[][] forms = {
            {"\"ex:a/ex:b\"", "ex:a/ex:b"},
            {"{\"seq\":[\"ex:a\",{\"inv\":{\"id\":\"ex:b\"}}]}", "ex:a/^<ex:b>"},
            {
                "{\"alt\":[{\"zeroOrMore\":\"ex:a\"},{\"oneOrMore\":\"ex:b\"},{\"zeroOrOne\":\"ex:c\"}]}",
                "ex:a*|ex:b+|ex:c?"
            },
            {"{\"negatedPropertySet\":[\"ex:a\",{\"inv\":\"ex:b\"}]}", "!(ex:a|^ex:b)"}
        };
        for (String[] form : forms) {
            ShapeDefinition shape = catalog(task("{\"label\":\"a\",\"path\":" + form[0] + "}"))
                    .find(TASK)
                    .orElseThrow();
            assertEquals(PathExpression.parse(form[1]), shape.property("a").path());
        }
    }

    @Test
    void aScopeIsForItsThreadAndEndsWithAnError() {
        ShapeCatalog.withShapeCatalog(MAIN, () -> {
            assertSame(MAIN, ShapeCatalog.active().orElseThrow());
            assertEquals(
                    Optional.empty(),
                    CompletableFuture.supplyAsync(ShapeCatalog::active).join());
            return null;
        });
        assertThrows(ArithmeticException.class, () -> ShapeCatalog.withShapeCatalog(MAIN, () -> Math.floorDiv(1, 0)));
        assertEquals(Optional.empty(), ShapeCatalog.active());
    }

    @Test
    void aDatasetIsCalledOutsideTheScope() {
        FakeDataset dataset = new FakeDataset(query -> {
            assertEquals(Optional.empty(), ShapeCatalog.active());
            return "[]";
        });
        List<Row> rows = ShapeCatalog.withShapeCatalog(
                MAIN, () -> DynamicShape.of(TASK).select("title").exec(dataset));
        assertEquals(List.of(), rows);
        dataset.supporting();
        assertEquals(false, ShapeCatalog.withShapeCatalog(MAIN, () -> DynamicShape.of(TASK)
                .exists("https://example.org/1")
                .exec(dataset)));
    }

    @Test
    void aGeneratedModelKeepsItsOwnShape() {
        assertEquals(Person_.select(p -> p.hobby).toJson(), ShapeCatalog.withShapeCatalog(MAIN, () -> Person_.select(
                        p -> p.hobby)
                .toJson()));
    }

    /** Its IRI says where its data is, whoever reads the shape from what. */
    @Test
    void theRoutesKnowAShapeByItsIri() {
        FakeDataset tasks = FakeDataset.answering("[]");
        LinkedStorage.setDatasetForShapes(tasks, MAIN.shape(TASK));
        try {
            assertSame(
                    tasks, LinkedStorage.getDatasetForShapeClass(MAIN.find(TASK).orElseThrow()));
        } finally {
            LinkedStorage.unsetDatasetForShape(TASK);
        }
    }

    @Test
    void theRegistryTakesNoShapeOfACatalog() {
        ShapeDefinition task = MAIN.find(TASK).orElseThrow();
        assertSame(MAIN, task.catalog());
        assertNull(Person_.SHAPE.definition().catalog());
        assertThrows(IllegalArgumentException.class, () -> new ShapeRegistry().register(task));
        assertThrows(
                IllegalStateException.class,
                () -> ShapeCatalog.withShapeCatalog(MAIN, () -> ShapeSync.to(FakeDataset.answering("[]"))));
        ShapeSync sync = ShapeSync.to(FakeDataset.answering("[]"), new ShapeRegistry());
        assertThrows(IllegalStateException.class, () -> ShapeCatalog.withShapeCatalog(MAIN, sync::all));
    }
}
