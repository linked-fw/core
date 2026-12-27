package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.processor.Compiler;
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

    /** What the names in the examples stand for. */
    private static final String START =
            """
            package examples;

            import static cm.linked.query.Expr.*;
            import static cm.linked.query.Linked.*;
            import static cm.linked.query.Order.*;

            import cm.linked.*;
            import cm.linked.fixtures.notes.*;
            import cm.linked.fixtures.people.*;
            import cm.linked.fixtures.span.*;
            import cm.linked.graph.*;
            import cm.linked.ontology.*;
            import cm.linked.query.*;
            import cm.linked.shacl.*;
            import cm.linked.shape.*;
            import cm.linked.storage.*;
            import cm.linked.turtle.*;
            import java.util.*;

            abstract class Examples {
                static final Ref ref = Ref.of("https://acme.example/moa");
                static final Ref a = ref;
                static final Ref b = Ref.of("https://acme.example/jinx");
                static final String id = "https://acme.example/moa";
                static final String iri = id;
                static final String json = "[]";
                static final String name = "main";
                static final String url = "https://data.acme.example";
                static final String token = "secret";
                static final Map<String, String> map = Map.of();
                static final Map<String, String> variables = map;
                static final List<Ref> list = List.of(a, b);
                static final Fragment card = Person_.select(p -> p.hobby);
                static final FieldSet names = FieldSet.of(Person_.SHAPE, "name");
                static final FieldSet hobbies = FieldSet.of(Person_.SHAPE, "hobby");
                static final GraphContent turtle = GraphContent.turtle("");
                static final GraphContent content = turtle;
                static final ShapeRegistry registry = ShapeRegistry.global();
                static final ShapeDefinition shape = Person_.SHAPE.definition();
                abstract Dataset dataset();
                static void show(Object value) {}
            """;

    /** Whole expressions: a call on a generated model, on a class of the library, or on the person of a query. */
    @Test
    void showsCodeThatCompiles() throws IOException {
        Pattern code = Pattern.compile("`([^`]+)`");
        Pattern whole = Pattern.compile("(new )?[A-Z]\\w*[.(].*\\)|(registry|shape|content)\\..*\\)");
        StringBuilder all = new StringBuilder(START);
        int found = 0;
        for (Map.Entry<String, Row> row : rows().entrySet()) {
            // In a table a declaration stands between the others: those of shapes are covered by the README.
            if (row.getKey().startsWith("shape.")) {
                continue;
            }
            Matcher example = code.matcher(row.getValue().example);
            while (example.find()) {
                String text = example.group(1).replaceAll("\\bdataset\\b(?!\\()", "dataset()");
                boolean statement =
                        text.matches(".*(run\\(\\)|Runnable::run\\))|(Prefix\\.(load|add)|LinkedStorage\\.set).*");
                if (text.startsWith("p.") && text.endsWith(")")) {
                    all.append("void e%d() { show(Person_.select(p -> { show(%s); return p.name; })); }\n"
                            .formatted(found++, text));
                } else if (whole.matcher(text).matches()) {
                    all.append((statement ? "void e%d() { %s; }\n" : "void e%d() { show(%s); }\n")
                            .formatted(found++, text));
                }
            }
        }
        assertTrue(found > 55, "Only " + found);
        assertEquals(
                List.of(),
                Compiler.compile(Map.of("examples.Examples", all + "}\n")).errors());
    }

    /**
     * The corpus test fails on a case without a query, so a feature of queries or shapes with cases is done. The layers
     * around them may lack one, and the table says so.
     */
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
            assertTrue(List.of("done", "todo", "no").contains(row.status), id);
            boolean queries = List.of("dsl", "shapes")
                    .contains(features.get(id).get("layer").textValue());
            assertTrue(!queries || features.get(id).get("cases").isEmpty() || row.status.equals("done"), id);
            if (row.tests.equals("—")) {
                assertEquals("todo", row.status, id);
                return;
            }
            for (String test : row.tests.replace("`", "").split(", ")) {
                assertTrue(tests.contains(test), () -> id + " names " + test);
            }
        });
    }
}
