package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.conformance.Cases.DoesNotCompile;
import cm.linked.processor.Compiler;
import cm.linked.processor.Compiler.Problem;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** The cases that cannot be written: each really is an error of the compiler, on its own line. */
class NotExpressibleTest {

    private static final String START =
            """
            package cm.linked.fixtures.people.wrong;

            import static cm.linked.fixtures.notes.Field.*;
            import static cm.linked.query.Expr.*;
            import static cm.linked.query.Linked.*;

            import cm.linked.*;
            import cm.linked.fixtures.notes.*;
            import cm.linked.fixtures.people.*;
            import cm.linked.fixtures.span.*;
            import cm.linked.graph.*;
            import cm.linked.ontology.*;
            import cm.linked.query.*;
            import cm.linked.shape.*;
            import java.util.List;
            import java.util.Set;

            interface Cases {
                String PROPS = "https://example.org/props/";
            """;

    @TestFactory
    Stream<DynamicTest> queries() {
        Map<Integer, String> lines = new LinkedHashMap<>();
        StringBuilder source = new StringBuilder(START);
        int next = (int) START.lines().count() + 1;
        for (Map.Entry<String, DoesNotCompile> one : cases(false).entrySet()) {
            lines.put(next++, one.getKey());
            source.append("static Object query")
                    .append(next)
                    .append("() { return ")
                    .append(one.getValue().code())
                    .append("; }\n");
        }
        List<Problem> errors = errors(source + "}");
        assertEquals(
                List.of(),
                errors.stream()
                        .filter(error -> !lines.containsKey((int) error.line()))
                        .toList());
        return lines.entrySet().stream().map(line -> {
            DoesNotCompile one = cases(false).get(line.getValue());
            return DynamicTest.dynamicTest(
                    line.getValue() + ": " + one.reason(),
                    () -> check(
                            one,
                            errors.stream()
                                    .filter(error -> error.line() == line.getKey())
                                    .toList()));
        });
    }

    /** One compilation for each: an error in an earlier phase would hide those of the processor. */
    @TestFactory
    Stream<DynamicTest> declarations() {
        return cases(true).entrySet().stream()
                .map(one -> DynamicTest.dynamicTest(
                        one.getKey() + ": " + one.getValue().reason(),
                        () -> check(
                                one.getValue(), errors(START + one.getValue().code() + "}"))));
    }

    private static Map<String, DoesNotCompile> cases(boolean declarations) {
        Map<String, DoesNotCompile> cases = new LinkedHashMap<>();
        Map<String, DoesNotCompile> all = new LinkedHashMap<>(CorpusTest.notExpressible());
        all.putAll(ShapeLayerTest.notExpressible());
        all.forEach((id, one) -> {
            if (one.code().startsWith("@") == declarations) {
                cases.put(id, one);
            }
        });
        return cases;
    }

    private static List<Problem> errors(String source) {
        return Compiler.compile(Map.of("cm.linked.fixtures.people.wrong.Cases", source))
                .errors();
    }

    private static void check(DoesNotCompile one, List<Problem> errors) {
        assertFalse(errors.isEmpty(), () -> "This compiles: " + one.code());
        assertTrue(
                errors.stream().anyMatch(error -> error.message().contains(one.error())),
                () -> "Expected \"" + one.error() + "\", got " + errors);
    }
}
