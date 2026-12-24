package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.shape.HashTexts;
import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeTurtle;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import java.util.List;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** The shapes that the contract gives as data only, read from that data. */
class ShapesAsDataTest {

    private static final String PACKAGE = "https://linked.cm/shape/field-notes/";

    @TestFactory
    Stream<DynamicTest> areTheSameShapes() {
        ArrayNode data = Contract.next("shapes-layer.json").get("data").deepCopy();
        List<JsonNode> given = StreamSupport.stream(data.spliterator(), false).toList();
        // A catalog has every shape that another one names.
        for (String named : List.of("Entry", "Topic", "Section", "Route")) {
            data.addObject().put("id", PACKAGE + named).put("label", named).putArray("propertyShapes");
        }
        ShapeCatalog catalog = ShapeCatalog.fromJson("contract", data.toString());
        return given.stream()
                .map(shape -> dynamicTest(shape.get("label").textValue(), () -> {
                    ShapeDefinition read =
                            catalog.find(shape.get("id").textValue()).orElseThrow();
                    JsonNode hash = one("shape-hash.shapes/", shape);
                    String[] texts = HashTexts.of(read);
                    assertEquals(hash.get("canonical").textValue(), texts[0]);
                    assertEquals(hash.get("hash").textValue(), texts[1]);
                    assertEquals(
                            one("turtle.shapes/", shape).get("turtle").textValue(),
                            new ShapeTurtle()
                                    .prefix("field", "https://example.org/field/")
                                    .write(read));
                }));
    }

    private static JsonNode one(String feature, JsonNode shape) {
        List<JsonNode> found = Contract.nextCases("shapes").stream()
                .filter(one -> one.get("id")
                        .textValue()
                        .equals(feature + shape.get("label").textValue()))
                .toList();
        assertTrue(found.size() == 1, () -> feature + shape.get("label"));
        return found.get(0);
    }
}
