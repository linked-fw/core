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
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/** The Java in the README compiles. */
class ReadmeTest {

    private static final String START =
            """
            package com.acme.crm;

            import static cm.linked.query.Expr.*;
            import static cm.linked.query.Linked.*;
            import static cm.linked.query.Order.*;

            import cm.linked.*;
            import cm.linked.ontology.*;
            import cm.linked.query.*;
            import cm.linked.shape.*;
            import cm.linked.storage.*;
            import java.time.*;
            import java.util.*;
            import java.util.concurrent.*;

            """;

    private static final Pattern BLOCK = Pattern.compile("```java\n(.*?)```", Pattern.DOTALL);
    private static final Pattern NAME = Pattern.compile("interface (\\w+)");

    @Test
    void compiles() throws IOException {
        String readme = Files.readString(Path.of("..", "README.md"));
        List<String> blocks =
                BLOCK.matcher(readme).results().map(block -> block.group(1)).toList();
        Map<String, String> sources = new LinkedHashMap<>();
        List<String> queries = new ArrayList<>();
        for (String block : blocks) {
            List<MatchResult> names = NAME.matcher(block).results().toList();
            if (names.isEmpty()) {
                queries.add("static void example" + queries.size() + "() {\n" + block + "}\n");
            } else {
                sources.put("com.acme.crm." + names.get(0).group(1), START + block);
            }
        }
        assertEquals(2, sources.size());
        assertTrue(queries.size() > 8);
        sources.put(
                "com.acme.crm.package-info",
                "@cm.linked.shape.LinkedPackage(name = \"@acme/crm\")\npackage com.acme.crm;\n");
        sources.put(
                "com.acme.crm.Examples",
                START
                        + "interface Examples {\nDataset dataset = new RemoteDataset(\"https://data.example.org\");\nstatic String post(String url, String json) { return json; }\n"
                        + String.join("", queries) + "}\n");
        assertEquals(List.of(), Compiler.compile(sources).errors());
    }
}
