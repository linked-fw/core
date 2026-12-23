package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** FEATURES.md says what is true. */
class FeaturesTest {

    private static final Pattern ROW =
            Pattern.compile("^\\| `([^`]+)` \\| (\\S+) \\| (.+) \\| ([^|]*) \\|$", Pattern.MULTILINE);

    private record Row(String status, String example, String tests) {}

    private static Map<String, Row> rows() throws IOException {
        Map<String, Row> rows = new LinkedHashMap<>();
        Matcher row = ROW.matcher(Files.readString(Contract.LIBRARY.resolve("FEATURES.md")));
        while (row.find()) {
            rows.put(row.group(1), new Row(row.group(2), row.group(3), row.group(4)));
        }
        return rows;
    }

    @Test
    void listsTheFeaturesOfTheContract() throws IOException {
        List<String> features = Contract.read("features.json").get("features").findValuesAsText("id");
        assertEquals(features, List.copyOf(rows().keySet()));
    }

    /** The corpus test fails on a case without a query, so a feature with cases is done or that test is red. */
    @Test
    void hasAKnownStatusAndNamesItsTests() throws IOException {
        List<String> tests;
        try (Stream<Path> files = Files.walk(Contract.LIBRARY.resolve("conformance/src/test/java"))) {
            tests = files.map(file -> file.getFileName().toString().replace(".java", ""))
                    .toList();
        }
        Map<String, JsonNode> features = Contract.read("features.json").get("features").findParents("id").stream()
                .collect(Collectors.toMap(one -> one.get("id").textValue(), one -> one));
        rows().forEach((id, row) -> {
            assertTrue(List.of("done", "todo").contains(row.status), id);
            assertTrue(features.get(id).get("cases").isEmpty() || row.status.equals("done"), id);
            for (String test : row.tests.replace("`", "").split(", ")) {
                assertTrue(tests.contains(test), () -> id + " names " + test);
            }
        });
    }
}
