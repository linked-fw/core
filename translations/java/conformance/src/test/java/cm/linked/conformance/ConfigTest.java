package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.storage.DatasetsConfig;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** Every case of the contract about the file that names the datasets. */
class ConfigTest {

    @TestFactory
    Stream<DynamicTest> readsTheFile() {
        return Contract.nextCases("config").stream()
                .filter(one -> one.has("file"))
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> check(one)));
    }

    private static void check(JsonNode one) {
        Map<String, String> variables = new HashMap<>();
        one.get("env")
                .fields()
                .forEachRemaining(variable ->
                        variables.put(variable.getKey(), variable.getValue().textValue()));
        String file = one.get("file").toString();
        if (one.has("error")) {
            String said = assertThrows(IllegalArgumentException.class, () -> DatasetsConfig.parse(file, variables))
                    .getMessage();
            // Which entry or variable is wrong is the first name that core quotes.
            String[] quoted = one.at("/error/message").textValue().split("\"");
            assertTrue(quoted.length < 2 || said.contains(quoted[1]), said);
            return;
        }
        JsonNode expected = one.get("result");
        for (JsonNode entry : expected.get("datasets")) {
            if (entry.get("config").isNull()) {
                // The contract lets a library take this as an empty object.
                ((ObjectNode) entry).putObject("config");
            }
        }
        // Reading it again gives both sides the same types of numbers.
        assertEquals(
                expected,
                Contract.parse(
                        Contract.tree(DatasetsConfig.parse(file, variables).toMap())
                                .toString()));
    }
}
