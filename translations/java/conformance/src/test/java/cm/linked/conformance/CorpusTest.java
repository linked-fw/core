package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicContainer.dynamicContainer;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Prefix;
import cm.linked.conformance.Cases.DoesNotCompile;
import cm.linked.conformance.Cases.Entry;
import cm.linked.conformance.Cases.Refused;
import cm.linked.conformance.Cases.SameAs;
import cm.linked.conformance.Cases.Wire;
import cm.linked.fixtures.notes.Field;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DynamicNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

/** Every case of the wire contract, against the queries this library builds for it. */
class CorpusTest {

    static final Cases CASES = define();

    private static final Map<String, Entry> ENTRIES = CASES.entries();

    private static Cases define() {
        Cases cases = new Cases();
        ScopeCases.define(cases);
        ExtensionCases.define(cases);
        SharedCases.define(cases);
        LiteralCases.define(cases);
        WhereCases.define(cases);
        ExpressionCases.define(cases);
        SelectCases.define(cases);
        FieldSetCases.define(cases);
        GroupCases.define(cases);
        MutationCases.define(cases);
        RawCases.define(cases);
        ValueCases.define(cases);
        ShapeCases.define(cases);
        FixtureCases.define(cases);
        return cases;
    }

    @BeforeAll
    static void registerPrefixes() {
        Prefix.add("field", Field.NS);
        Prefix.add("ex", "https://data.example.org/");
    }

    @TestFactory
    Stream<DynamicNode> writesTheSameJson() {
        Map<String, List<Contract.Case>> features = Contract.cases().stream()
                .collect(Collectors.groupingBy(Contract.Case::feature, LinkedHashMap::new, Collectors.toList()));
        return features.entrySet().stream()
                .map(feature -> dynamicContainer(
                        feature.getKey(),
                        feature.getValue().stream()
                                .map(one -> dynamicTest(one.id() + ": " + one.title(), () -> check(one)))));
    }

    private static void check(Contract.Case one) {
        Entry entry = ENTRIES.get(one.id());
        assertNotNull(entry, () -> "No query for " + one.id());
        if (entry instanceof Wire query) {
            assertEquals(one.wire(), query.json().get());
        } else if (entry instanceof Refused query) {
            assertNull(one.wire(), "This library refuses what the contract allows");
            RuntimeException refusal = assertThrows(RuntimeException.class, query.json()::get);
            assertTrue(
                    refusal instanceof IllegalArgumentException
                            || refusal instanceof IllegalStateException
                            || refusal instanceof UnsupportedOperationException,
                    () -> "Not a deliberate refusal: " + refusal);
            assertTrue(refusal.getMessage().length() > 20, () -> "Says too little: " + refusal.getMessage());
        }
        if (entry instanceof SameAs query) {
            assertNull(one.wire());
            String wire = Contract.cases().stream()
                    .filter(other -> other.id().equals(query.other()))
                    .findFirst()
                    .orElseThrow()
                    .wire();
            assertNotNull(wire);
            assertEquals(wire, query.json().get());
        }
        // That it does not compile is checked in one go, by NotExpressibleTest.
        if (entry instanceof DoesNotCompile query) {
            assertNull(one.wire(), () -> "The contract allows " + query.code());
        }
    }

    /** Shows how the cases are met, and which ones the compiler already refuses. */
    @AfterAll
    static void report() {
        Map<String, Long> kinds = ENTRIES.values().stream()
                .collect(Collectors.groupingBy(
                        entry -> entry.getClass().getSimpleName(), TreeMap::new, Collectors.counting()));
        StringBuilder report = new StringBuilder("Cases of the contract: " + ENTRIES.size() + " " + kinds + "\n");
        report.append("Refused by the compiler:\n");
        notExpressible().forEach((id, one) -> report.append("  %s: %s%n".formatted(id, one.reason())));
        System.out.print(report);
    }

    @Test
    void hasNoQueryWithoutACase() {
        Set<String> unknown = new TreeSet<>(ENTRIES.keySet());
        Contract.cases().forEach(one -> unknown.remove(one.id()));
        assertEquals(Set.of(), unknown);
    }

    static Map<String, DoesNotCompile> notExpressible() {
        Map<String, DoesNotCompile> found = new LinkedHashMap<>();
        ENTRIES.forEach((id, entry) -> {
            if (entry instanceof DoesNotCompile snippet) {
                found.put(id, snippet);
            }
        });
        return found;
    }
}
