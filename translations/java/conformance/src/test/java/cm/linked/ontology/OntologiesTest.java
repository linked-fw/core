package cm.linked.ontology;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Prefix;
import cm.linked.Ref;
import cm.linked.fixtures.vocabulary.Schema;
import cm.linked.ontology.Ontologies.SuggestedPrefix;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Vocabularies: the terms that come with the library, and the ontologies of an application. */
class OntologiesTest {

    private static Ontology find(String packageName, String name) {
        return Ontologies.registered().stream()
                .filter(one ->
                        one.packageName().equals(packageName) && one.name().equals(name))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void namesTermsAsTheTypeScriptLibraryDoes() {
        assertEquals("http://www.w3.org/1999/02/22-rdf-syntax-ns#type", Rdf.type);
        assertEquals("http://www.w3.org/2000/01/rdf-schema#label", Rdfs.label);
        assertEquals("http://www.w3.org/2001/XMLSchema#boolean", Xsd.boolean_);
        assertEquals("http://www.w3.org/ns/shacl#class", Shacl.class_);
        assertEquals("http://www.w3.org/2002/07/owl", Owl._ontologyResource);
        assertEquals(
                "https://linked.cm/ont/core/Package", LinkedCore.ns("Package").id());
        assertEquals("https://linked.cm/pkg/core/graph/default", Graphs.default_);
        assertEquals(Ref.of(Shacl.NodeShape), Shacl.ns("NodeShape"));
        assertEquals(
                Schema.ns("name"),
                NameSpace.createNameSpace("https://schema.org/").apply("name"));
    }

    @Test
    void comesWithItsOwnOntology() {
        Ontology core = Ontologies.registered().get(0);
        assertEquals("@_linked/core", core.packageName());
        assertEquals("core", core.name());
        assertEquals(LinkedCore.NAMESPACE, core.namespace());
        assertFalse(core.terms().isEmpty());
        assertTrue(core.load().get(0).contains("@prefix core: <https://linked.cm/ont/core/>"));
    }

    @Test
    void findsTheOntologiesOfTheApplication() {
        Ontology schema = find("@acme/vocabulary", "schema");
        assertEquals("https://schema.org/", schema.namespace());
        assertEquals(
                Map.of(
                        "Person", "https://schema.org/Person",
                        "name", "https://schema.org/name",
                        "knows", "https://schema.org/knows",
                        "_3DModel", "https://schema.org/3DModel"),
                schema.terms());
        assertEquals(List.of("schema.ttl"), schema.files());
        assertTrue(schema.load().get(0).contains("schema:Person a rdfs:Class"));
        assertTrue(Ontologies.suggestedPrefixes()
                .contains(new SuggestedPrefix("@acme/vocabulary", "schema", "https://schema.org/", "schema")));
    }

    @Test
    void registersByHand() {
        Ontology first = Ontology.of("@acme/by-hand", "one", "https://a.example/", Map.of());
        Ontology second = Ontology.of("@acme/by-hand", "one", "https://b.example/", Map.of());
        IllegalArgumentException twice =
                assertThrows(IllegalArgumentException.class, () -> Ontologies.register(first, second));
        assertTrue(twice.getMessage().contains("two ontologies with the name \"one\""), twice::getMessage);
        Ontologies.register(first);
        Ontologies.register(second);
        assertEquals("https://b.example/", find("@acme/by-hand", "one").namespace());
        assertEquals(Optional.empty(), second.suggestedPrefix());
        assertEquals(List.of(), second.load());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "My", "a b", "-a", "a--b", "a/b", "é"})
    void refusesNamesThatAreNone(String name) {
        assertThrows(IllegalArgumentException.class, () -> Ontology.of("@a/b", name, "https://a.example/", Map.of()));
    }

    @Test
    void refusesWhatIsIncomplete() {
        assertThrows(IllegalArgumentException.class, () -> Ontology.of("@a/b", "a", "", Map.of()));
        Ontology ontology = Ontology.of("@a/b", "a", "https://a.example/", Map.of());
        assertThrows(IllegalArgumentException.class, () -> ontology.withSuggestedPrefix("1a"));
        assertThrows(IllegalArgumentException.class, () -> ontology.withSuggestedPrefix(""));
        assertThrows(IllegalArgumentException.class, () -> ontology.withData(file -> null));
        String missing = assertThrows(
                        UncheckedIOException.class,
                        ontology.withData(OntologiesTest.class::getResourceAsStream, "none.ttl")::load)
                .getMessage();
        assertTrue(missing.contains("none.ttl"), missing);
    }

    @Test
    void readsAndWritesPrefixes() {
        Map<String, String> map = Map.of("a", "https://a.example/", "b", "https://a.example/x#");
        assertEquals("https://a.example/y:z", Prefix.toFull("a:y:z", map));
        assertEquals("urn:isbn:1", Prefix.toFull("urn:isbn:1", map));
        assertEquals(Optional.of("a:y"), Prefix.toPrefixed("https://a.example/y", map));
        assertEquals(Optional.of("a:"), Prefix.toPrefixed("https://a.example/", map));
        assertEquals(Optional.empty(), Prefix.toPrefixed("https://a.example/y/z", map));
        assertEquals(Optional.empty(), Prefix.toPrefixed("https://a.example/y.", map));
        assertEquals(Optional.empty(), Prefix.toPrefixed("https://other.example/y", map));
        assertEquals(Optional.of("b"), Prefix.getPrefix("https://a.example/x#", map));
        assertEquals(Optional.of("https://a.example/"), Prefix.getFullUri("a", map));
        assertTrue(Prefix.isFullIri("MAILTO:a@b.example"));
        assertFalse(Prefix.isFullIri("schema:name"));
    }

    /** Tests run one at a time, and those that need prefixes load their own. */
    @Test
    void loadsTheMapOfTheApplication() {
        Map<String, String> before = Prefix.toMap();
        try {
            Prefix.load(Map.of("schema", Schema.NAMESPACE));
            assertEquals(Map.of("schema", "https://schema.org/"), Prefix.toMap());
            assertEquals("schema:name", Prefix.toPrefixedIfPossible(Schema.name));
            for (Map<String, String> wrong : List.of(Map.of("a b", "https://a.example/"), Map.of("a", ""))) {
                assertThrows(IllegalArgumentException.class, () -> Prefix.load(wrong));
            }
            assertEquals(1, Prefix.toMap().size());
            Prefix.add("later", Schema.NAMESPACE);
            assertEquals(Optional.of("later"), Prefix.getPrefix(Schema.name));
            assertArrayEquals(
                    new String[] {"schema", "later"}, Prefix.toMap().keySet().toArray());
            Prefix.delete("later");
            Prefix.clear();
            assertEquals(Map.of(), Prefix.toMap());
            assertEquals(Schema.name, Prefix.toPrefixedIfPossible(Schema.name));
        } finally {
            Prefix.load(before);
        }
    }
}
