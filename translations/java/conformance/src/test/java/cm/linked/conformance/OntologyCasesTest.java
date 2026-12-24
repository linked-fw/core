package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Prefix;
import cm.linked.UnknownPrefixException;
import cm.linked.ontology.Graphs;
import cm.linked.ontology.LinkedCore;
import cm.linked.ontology.Ontologies;
import cm.linked.ontology.Ontology;
import cm.linked.ontology.Owl;
import cm.linked.ontology.Prov;
import cm.linked.ontology.Rdf;
import cm.linked.ontology.Rdfs;
import cm.linked.ontology.Sd;
import cm.linked.ontology.Shacl;
import cm.linked.ontology.Xsd;
import com.fasterxml.jackson.databind.JsonNode;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Consumer;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import javax.lang.model.SourceVersion;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

/**
 * Every case of the contract about ontologies and prefixes, but those on the names of generated constants: here people
 * write the constants.
 */
class OntologyCasesTest {

    private static final Map<String, Class<?>> VOCABULARIES = Map.of(
            "rdf", Rdf.class,
            "rdfs", Rdfs.class,
            "xsd", Xsd.class,
            "shacl", Shacl.class,
            "owl", Owl.class,
            "prov", Prov.class,
            "sd", Sd.class,
            "core", LinkedCore.class);

    @TestFactory
    Stream<DynamicTest> vocabularies() {
        JsonNode file = Contract.next("ontologies.json");
        return StreamSupport.stream(file.get("vocabularies").spliterator(), false)
                .map(vocabulary -> dynamicTest(vocabulary.get("name").textValue(), () -> {
                    Map<String, String> expected = new TreeMap<>();
                    expected.put("NAMESPACE", vocabulary.get("namespace").textValue());
                    vocabulary
                            .get("terms")
                            .forEach(term -> expected.put(
                                    javaName(term.get("name").textValue()),
                                    term.get("iri").textValue()));
                    assertEquals(
                            expected,
                            constants(VOCABULARIES.get(vocabulary.get("name").textValue())));
                }));
    }

    @Test
    void graphs() {
        Map<String, String> expected = new TreeMap<>();
        Contract.next("ontologies.json")
                .get("graphs")
                .forEach(graph -> expected.put(
                        javaName(graph.get("name").textValue()),
                        graph.get("iri").textValue()));
        assertEquals(expected, constants(Graphs.class));
    }

    private static String javaName(String name) {
        return SourceVersion.isKeyword(name) ? name + "_" : name;
    }

    private static Map<String, String> constants(Class<?> type) {
        Map<String, String> constants = new TreeMap<>();
        for (Field field : type.getFields()) {
            // The IRI of the vocabulary itself is no term of it.
            if (Modifier.isStatic(field.getModifiers()) && !field.getName().equals("_ontologyResource")) {
                try {
                    constants.put(field.getName(), field.get(null).toString());
                } catch (IllegalAccessException e) {
                    throw new IllegalStateException(e);
                }
            }
        }
        return constants;
    }

    @TestFactory
    Stream<DynamicTest> registers() {
        return cases("ontologies.register/", one -> {
            for (int i = 0; i < one.get("register").size(); i++) {
                JsonNode call = one.get("register").get(i);
                if (one.path("error").path("call").asInt(-1) == i) {
                    assertRefused(() -> register(call));
                } else {
                    register(call);
                }
            }
            List<String> packages = new ArrayList<>();
            one.get("register").forEach(call -> packages.add(call.get("package").textValue()));
            List<Map<String, Object>> registered = Ontologies.registered().stream()
                    .filter(ontology -> packages.contains(ontology.packageName()))
                    .map(ontology -> Map.<String, Object>of(
                            "package", ontology.packageName(),
                            "name", ontology.name(),
                            "namespace", ontology.namespace(),
                            "data", ontology.files(),
                            "terms", ontology.terms()))
                    .toList();
            assertEquals(one.get("registered"), Contract.tree(registered));
            List<Map<String, String>> suggested = Ontologies.suggestedPrefixes().stream()
                    .filter(ontology -> packages.contains(ontology.packageName()))
                    .map(ontology -> Map.of(
                            "package", ontology.packageName(),
                            "name", ontology.name(),
                            "namespace", ontology.namespace(),
                            "prefix", ontology.prefix()))
                    .toList();
            assertEquals(one.get("suggested"), Contract.tree(suggested));
        });
    }

    private static void register(JsonNode call) {
        List<Ontology> ontologies = new ArrayList<>();
        for (JsonNode one : call.get("ontologies")) {
            Map<String, String> terms = new LinkedHashMap<>();
            one.path("terms")
                    .fields()
                    .forEachRemaining(term ->
                            terms.put(term.getKey(), term.getValue().get("id").textValue()));
            Ontology ontology = Ontology.of(
                    call.get("package").textValue(),
                    one.get("name").textValue(),
                    one.path("namespace").textValue(),
                    terms);
            if (one.has("suggestedPrefix")) {
                ontology =
                        ontology.withSuggestedPrefix(one.get("suggestedPrefix").textValue());
            }
            if (one.has("data")) {
                String[] files = StreamSupport.stream(one.get("data").spliterator(), false)
                        .map(JsonNode::textValue)
                        .toArray(String[]::new);
                ontology = ontology.withData(OntologyCasesTest.class::getResourceAsStream, files);
            }
            ontologies.add(ontology);
        }
        Ontologies.register(ontologies.toArray(Ontology[]::new));
    }

    @TestFactory
    Stream<DynamicTest> prefixes() {
        return cases("prefixes.", one -> {
            Map<String, String> before = Prefix.toMap();
            try {
                Prefix.load(texts(one.path("before")));
                if (one.has("error")) {
                    assertRefused(() -> Prefix.load(texts(one.get("prefixes"))));
                } else {
                    Prefix.load(texts(one.get("prefixes")));
                }
                one.get("calls").forEach(OntologyCasesTest::call);
                assertEquals(texts(one.get("loaded")), Prefix.toMap());
                assertEquals(
                        List.copyOf(texts(one.get("loaded")).keySet()),
                        List.copyOf(Prefix.toMap().keySet()));
            } finally {
                Prefix.load(before);
            }
        });
    }

    private static void call(JsonNode call) {
        String value = call.get("value").textValue();
        switch (call.get("call").textValue()) {
            case "toFull" -> {
                if (call.has("unknownPrefix")) {
                    UnknownPrefixException unknown =
                            assertThrows(UnknownPrefixException.class, () -> Prefix.toFull(value));
                    assertEquals(call.at("/unknownPrefix/prefix").textValue(), unknown.prefix());
                } else {
                    assertEquals(call.get("result").textValue(), Prefix.toFull(value));
                }
            }
            case "toPrefixed" -> assertEquals(
                    call.get("result").textValue(), Prefix.toPrefixed(value).orElse(null));
            case "isFullIri" -> assertEquals(call.get("result").booleanValue(), Prefix.isFullIri(value));
            default -> throw new IllegalArgumentException("A call that this test does not know: " + call);
        }
    }

    private static Map<String, String> texts(JsonNode object) {
        Map<String, String> texts = new LinkedHashMap<>();
        object.fields()
                .forEachRemaining(one -> texts.put(one.getKey(), one.getValue().textValue()));
        return texts;
    }

    private static void assertRefused(Runnable action) {
        IllegalArgumentException refusal = assertThrows(IllegalArgumentException.class, action::run);
        assertFalse(refusal.getMessage().isBlank());
    }

    private static Stream<DynamicTest> cases(String start, Consumer<JsonNode> check) {
        return Contract.nextCases("ontologies").stream()
                .filter(one -> one.get("id").textValue().startsWith(start))
                .filter(one -> !one.path("untyped").booleanValue())
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> check.accept(one)));
    }
}
