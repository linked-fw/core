package cm.linked.shape;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Property paths as text. */
class PathExpressionTest {

    @ParameterizedTest
    @ValueSource(
            strings = {
                "ex:a",
                "<https://example.org/a>",
                "ex:a/ex:b",
                "ex:a|(ex:b/ex:c)",
                "(ex:a|ex:b)/ex:c",
                "^ex:a",
                "(ex:a/ex:b)*",
                "^(ex:a/ex:b)",
                "ex:a+/ex:b?",
                "!(ex:a|^ex:b)"
            })
    void readsWhatItWrites(String text) {
        assertEquals(text, PathExpression.parse(text).toString());
    }

    @Test
    void readsAFullIriWithoutBrackets() {
        assertEquals(new PathExpression.Step("https://example.org/a"), PathExpression.parse("https://example.org/a"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "/", "ex:a/", "ex:a|", "(ex:a", "ex:a)", "name", "<a b>", "!ex:a/", "ex:a ex:b"})
    void refusesTheRest(String text) {
        IllegalArgumentException refusal =
                assertThrows(IllegalArgumentException.class, () -> PathExpression.parse(text));
        assertTrue(refusal.getMessage().length() > 20, refusal::getMessage);
    }
}
