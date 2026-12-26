package com.acme.bikes;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.ontology.Ontologies;
import cm.linked.ontology.Ontology;
import cm.linked.storage.LinkedStorage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** The example runs, and the texts show it as it is. */
class ExampleTest {

    private static final Pattern PRINTED = Pattern.compile("```text\n(Jinx .*?)```", Pattern.DOTALL);

    @AfterEach
    void forgetDatasets() {
        LinkedStorage.setDefaultDataset(null);
        LinkedStorage.unsetDatasetForShape(Repair_.SHAPE);
    }

    @Test
    void printsWhatTheReadmeSays() throws IOException {
        ByteArrayOutputStream printed = new ByteArrayOutputStream();
        Main.run(Map.of(), new PrintStream(printed, true, StandardCharsets.UTF_8));
        String readme = Files.readString(Path.of("..", "README.md"));
        MatchResult shown = PRINTED.matcher(readme).results().findFirst().orElseThrow();
        assertEquals(shown.group(1), printed.toString(StandardCharsets.UTF_8).replace("\r\n", "\n"));
    }

    @Test
    void describesItsTerms() {
        Ontology shop = Ontologies.registered().stream()
                .filter(one -> one.packageName().equals("@acme/bikes"))
                .findFirst()
                .orElseThrow();
        String turtle = shop.load().get(0);
        assertTrue(shop.terms().size() > 10);
        shop.terms().keySet().forEach(term -> assertTrue(turtle.contains("shop:" + term + " a "), term));
    }
}
