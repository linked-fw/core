package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;

import cm.linked.query.QueryExtension;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** The extension of these tests is the one that the contract describes. */
class ExtensionTest {

    @Test
    void isTheOneOfTheContract() {
        QueryExtension span = QueryExtension.registered().stream()
                .filter(extension -> extension.name().equals("span"))
                .findFirst()
                .orElseThrow();
        JsonNode document = Contract.read("extension.json");
        assertEquals(document.get("name").textValue(), span.name());
        Map<String, String> iris = new LinkedHashMap<>();
        document.get("functions")
                .fields()
                .forEachRemaining(
                        one -> iris.put(one.getKey(), one.getValue().get("iri").textValue()));
        document.get("aggregates")
                .fields()
                .forEachRemaining(
                        one -> iris.put(one.getKey(), one.getValue().get("iri").textValue()));
        Map<String, String> own = new LinkedHashMap<>();
        span.functions().forEach((name, function) -> own.put(name, function.iri()));
        span.aggregates().forEach((name, function) -> own.put(name, function.iri()));
        assertEquals(iris, own);
        assertEquals(
                List.of("https://example.org/field/whole"),
                span.functions().get("measure").trailing());
    }
}
