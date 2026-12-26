package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.processor.Compiler;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** The Java in the README compiles. */
class ReadmeTest {

    private static final String START =
            """
            package com.acme.crm;

            import static cm.linked.query.Expr.*;
            import static cm.linked.query.Linked.*;
            import static cm.linked.query.Order.*;
            import static com.acme.crm.Geo.*;

            import cm.linked.*;
            import cm.linked.ontology.*;
            import cm.linked.query.*;
            import cm.linked.shape.*;
            import cm.linked.storage.*;
            import java.nio.file.*;
            import java.time.*;
            import java.util.*;
            import java.util.concurrent.*;

            """;

    /** What the examples of the README lean on and do not show. */
    private static final Map<String, String> SUPPORT = Map.of(
            "Schema",
            """
            @LinkedOntology(name = "schema", suggestedPrefix = "schema")
            public final class Schema {
                public static final String NAMESPACE = "https://schema.org/";
                %s
                public static Ref ns(String term) { return Ref.of(NAMESPACE + term); }
                private Schema() {}
            }
            """
                    .formatted(Stream.of(
                                    "Person",
                                    "Employee",
                                    "Pet",
                                    "Dog",
                                    "Place",
                                    "location",
                                    "name",
                                    "hobby",
                                    "nickName",
                                    "age",
                                    "status",
                                    "isRealPerson",
                                    "birthDate",
                                    "lastSeen",
                                    "bestFriend",
                                    "knows",
                                    "pet",
                                    "favourite",
                                    "department",
                                    "guardDogLevel")
                            .map(term -> "public static final String " + term + " = NAMESPACE + \"" + term + "\";")
                            .collect(Collectors.joining("\n"))),
            "Pet",
            "@LinkedShape(targetClass = Schema.Pet)\npublic interface Pet extends Shape {}\n",
            "Dog",
            """
            @LinkedShape(targetClass = Schema.Dog)
            public interface Dog extends Pet {
                @LiteralProperty(path = Schema.guardDogLevel)
                Integer guardDogLevel();
            }
            """);

    private static final Pattern BLOCK = Pattern.compile("```java\n(.*?)```", Pattern.DOTALL);
    private static final Pattern NAME =
            Pattern.compile("^public (?:interface|record|final class) (\\w+)", Pattern.MULTILINE);

    static List<String> blocks(String file) throws IOException {
        String text = Files.readString(Contract.LIBRARY.resolve(file));
        return BLOCK.matcher(text).results().map(block -> block.group(1)).toList();
    }

    /** Whether the example has these lines, whatever their indent. */
    static boolean isInTheExample(String block) throws IOException {
        StringBuilder example = new StringBuilder();
        try (Stream<Path> files = Files.walk(Contract.LIBRARY.resolve("examples/src/main/java"))) {
            for (Path file : files.filter(Files::isRegularFile).toList()) {
                example.append(Files.readString(file)).append('\n');
            }
        }
        String all = withoutIndent(example.toString());
        return Stream.of(block.split("\n\n")).allMatch(part -> all.contains(withoutIndent(part)));
    }

    private static String withoutIndent(String text) {
        return text.lines().map(String::strip).collect(Collectors.joining("\n"));
    }

    @Test
    void compiles() throws IOException {
        Map<String, String> sources = new LinkedHashMap<>();
        SUPPORT.forEach((name, source) -> sources.put("com.acme.crm." + name, START + source));
        List<String> queries = new ArrayList<>();
        Map<String, String> program = new LinkedHashMap<>();
        Matcher file = Pattern.compile("^public (?:interface|class) (\\w+)", Pattern.MULTILINE)
                .matcher("");
        int shown = 0;
        for (String block : blocks("README.md")) {
            Matcher name = NAME.matcher(block);
            if (block.contains("package com.acme.notes;")) {
                // A whole file.
                program.put("com.acme.notes." + (file.reset(block).find() ? file.group(1) : "package-info"), block);
            } else if (isInTheExample(block)) {
                shown++;
            } else if (name.find()) {
                sources.put("com.acme.crm." + name.group(1), START + block);
            } else if (block.startsWith("static ")) {
                queries.add(block);
            } else {
                queries.add("static void example" + queries.size() + "() throws Exception {\n" + block + "}\n");
            }
        }
        assertEquals(3, program.size());
        assertEquals(List.of(), Compiler.compile(program).errors());
        assertEquals(7, shown);
        assertTrue(sources.containsKey("com.acme.crm.Person") && sources.containsKey("com.acme.crm.Employee"));
        assertTrue(queries.size() > 35);
        sources.put(
                "com.acme.crm.package-info",
                "@cm.linked.shape.LinkedPackage(name = \"@acme/crm\")\npackage com.acme.crm;\n");
        sources.put(
                "com.acme.crm.Examples",
                START
                        + "interface Examples {\nDataset dataset = new RemoteDataset(\"https://data.example.org\");\n"
                        + String.join("", queries) + "}\n");
        assertEquals(List.of(), Compiler.compile(sources).errors());
    }

    @Test
    void showsTheExampleInTheReport() throws IOException {
        List<String> blocks = blocks("docs/report.md");
        assertEquals(7, blocks.size());
        for (String block : blocks) {
            assertTrue(isInTheExample(block), block);
        }
        // The JSON in the report is what the example sends.
        String report = Files.readString(Contract.LIBRARY.resolve("docs/report.md"));
        String answers = Files.readString(
                Contract.LIBRARY.resolve("examples/src/main/resources/com/acme/bikes/main.answers.txt"));
        Matcher json = Pattern.compile("```json\n(.*?)\n```", Pattern.DOTALL).matcher(report);
        assertTrue(json.find() && answers.contains(json.group(1)));
    }
}
