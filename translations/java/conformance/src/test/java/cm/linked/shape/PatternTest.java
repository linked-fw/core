package cm.linked.shape;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Patterns match what they match in JavaScript, where Java alone would say otherwise. */
class PatternTest {

    private static boolean matches(String pattern, String flags, String text) {
        return ShapeDefinition.builder(new PackageInfo("@acme/patterns"), "Holder")
                .parent(Shape_.SHAPE.definition())
                .property(PropertyDefinition.literal("p")
                        .path("https://example.org/p")
                        .pattern(pattern, flags))
                .build()
                .property("p")
                .matchesPattern(text);
    }

    /** The text that {@code RegExp.source} gives. */
    @Test
    void keepsPatternsAsJavaScriptWritesThem() {
        Map<String, String> sources = Map.of(
                "", "(?:)",
                "^a/b$", "^a\\/b$",
                "^a\\/b$", "^a\\/b$",
                "[/]", "[/]",
                "[a\n]/\n", "[a\\n]\\/\\n",
                "a\\\n", "a\\n",
                "\u2028[\\]/]/", "\\u2028[\\]/]\\/");
        sources.forEach((given, source) -> {
            assertEquals(source, JsPattern.normalized(given));
            assertEquals(source, JsPattern.normalized(source));
        });
    }

    static Arguments[] matches() {
        return new Arguments[] {
            Arguments.of("^\\d$", "", "٣", false),
            Arguments.of("\\bé", "", "é", false),
            Arguments.of("^\\s$", "", "\ufeff", true),
            Arguments.of("^.$", "", "\u0085", true),
            Arguments.of("^.$", "", "\u2028", false),
            Arguments.of("a$", "", "a\n", false),
            Arguments.of("a$", "m", "a\u2028b", true),
            Arguments.of("^[a&&b]$", "", "&", true),
            Arguments.of("^[[]$", "", "[", true),
            Arguments.of("^x{,3}$", "", "x{,3}", true),
            Arguments.of("^\\v$", "", "\u0085", false),
            Arguments.of("^\\h$", "", "h", true),
            Arguments.of("^[^]$", "", "\n", true),
            Arguments.of("[]", "", "a", false),
            // An emoji is two characters, unless the flag u is given.
            Arguments.of("^.$", "", "😀", false),
            Arguments.of("^..$", "", "😀", true),
            Arguments.of("^.{2}$", "u", "😀", false),
            Arguments.of("^.$", "u", "😀", true),
            Arguments.of("^[😀]$", "u", "😀", true),
            Arguments.of("^[^a]{2}$", "", "😀", true),
            Arguments.of("^\\u{1F600}$", "u", "😀", true),
            Arguments.of("^\\p{Lu}+$", "u", "ÉA", true),
            // With i and u together, the long s and the Kelvin sign are letters of a word.
            Arguments.of("^\\w$", "iu", "\u017f", true),
            Arguments.of("^[\\w]$", "iu", "\u212a", true),
            Arguments.of("^\\W$", "iu", "\u017f", false),
            Arguments.of("^\\W$", "iu", "\u212a", false),
            Arguments.of("^[^\\W]$", "iu", "\u212a", true),
            Arguments.of("\\bx", "iu", "\u212ax", false),
            Arguments.of("\\Bx", "iu", "\u017fx", true),
            Arguments.of("x\\b", "iu", "x\u017f", false),
            Arguments.of("^\\w$", "i", "\u017f", false),
            Arguments.of("^\\w$", "u", "\u212a", false),
            Arguments.of("^\\W$", "i", "\u212a", true),
            Arguments.of("\\bx", "i", "\u017fx", true),
            Arguments.of("\\bx", "u", "\u212ax", true),
            Arguments.of("^s$", "i", "ſ", false),
            Arguments.of("^s$", "iu", "ſ", true),
            Arguments.of("^é$", "i", "É", true),
            Arguments.of("^[à-ü]$", "i", "É", true),
            Arguments.of("^i$", "i", "İ", false),
            Arguments.of("^(?<year>\\d{4})-\\k<year>$", "", "2020-2020", true),
            Arguments.of("^(a)\\1$", "i", "aA", true),
        };
    }

    @ParameterizedTest
    @MethodSource
    void matches(String pattern, String flags, String text, boolean expected) {
        assertEquals(expected, matches(pattern, flags, text));
    }

    /** The README says so: JavaScript accepts the second text. */
    @Test
    void readsNothingBackFromAGroupThatTookNoPart() {
        assertTrue(matches("^(a)?b\\1$", "", "aba"));
        assertFalse(matches("^(a)?b\\1$", "", "b"));
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "(",
                ")",
                "[a",
                "a**",
                "a++",
                "(?i)a",
                "(?>a)",
                "[b-a]",
                "a\\",
                "{2}",
                "(?<n>a)(?<n>b)",
                "(?<=(a|bc)*)d"
            })
    void refusesWhatCannotBeRead(String pattern) {
        String message = assertThrows(IllegalArgumentException.class, () -> matches(pattern, "", "a"))
                .getMessage();
        assertTrue(message.startsWith("Invalid pattern"), message);
    }

    /** A shape can come from data. */
    @Test
    void neverHangsOnAPattern() {
        List<String> refused = List.of(
                "a".repeat(6_000),
                "(".repeat(2_000) + "a" + ")".repeat(2_000),
                "(?:(?:(?:){9999}){9999}){9999}",
                "(?:){2000000000}",
                "\\p{L}[\\P{ASCII}]".repeat(300));
        assertTimeoutPreemptively(Duration.ofSeconds(20), () -> {
            for (String pattern : refused) {
                assertThrows(IllegalArgumentException.class, () -> matches(pattern, "iu", "a"), pattern);
            }
            for (String pattern : List.of("^(a+)+$", "^(a|a)*$", "(x+x+)+y", "^(?:a|b)*$")) {
                String text = pattern.contains("x") ? "x".repeat(5_000) : "a".repeat(100_000) + "!";
                String message = assertThrows(IllegalArgumentException.class, () -> matches(pattern, "", text))
                        .getMessage();
                assertTrue(message.contains("takes too long"), message);
            }
            assertTrue(matches("^[^@\\s]+@[^@\\s]+$", "", "a".repeat(1_000_000) + "@b"));
            assertTrue(matches("^(?:[a-z]{1,63}\\.){1,8}[a-z]{2,63}$", "", "data.acme.example"));
        });
    }

    @Test
    void refusesAFlagItCannotFollow() {
        assertThrows(IllegalArgumentException.class, () -> matches("a", "y", "a"));
        assertThrows(IllegalArgumentException.class, () -> matches("a", "v", "a"));
        // These say how a search goes on, and a value is searched once.
        assertTrue(matches("A", "dgi", "a"));
    }
}
