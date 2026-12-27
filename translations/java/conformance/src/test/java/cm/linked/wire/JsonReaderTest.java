package cm.linked.wire;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The reader against Jackson. */
class JsonReaderTest {

    @ParameterizedTest
    @ValueSource(
            strings = {
                "[]",
                " [ { \"id\" : \"a\" , \"shapeHash\" : null } ,\n{} ] ",
                "{\"a\":[\"\",null],\"b\":{\"c\":[true,false,[[]]]}}",
                "\"\\\"\\\\\\/\\b\\f\\n\\r\\t\\u00e9\\ud83c\\udf89 é 🎉\"",
                "null"
            })
    void readsWhatJacksonReads(String json) throws Exception {
        assertEquals(new ObjectMapper().readValue(json, Object.class), JsonReader.read(json));
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "",
                " ",
                "[",
                "[1,]",
                "[1 2]",
                "{",
                "{a:1}",
                "{\"a\"}",
                "{\"a\":}",
                "{\"a\":1,}",
                "\"",
                "\"\\",
                "\"\\x\"",
                "\"\\u12",
                "\"\\u12g4\"",
                "\"\n\"",
                "tru",
                "nul",
                "01",
                "1.",
                "-",
                "+1",
                "NaN",
                "[]]",
                "<html>"
            })
    void refusesWhatIsNoJson(String json) {
        assertThrows(IllegalArgumentException.class, () -> JsonReader.read(json));
    }

    @Test
    void readsNumbersWithoutLoss() {
        assertEquals(
                List.of(
                        new BigDecimal("1.0"),
                        new BigDecimal("-0.10"),
                        9007199254740993L,
                        new BigDecimal("3.14159265358979323846264338327950288")),
                JsonReader.read("[1.0,-0.10,9007199254740993,3.14159265358979323846264338327950288]"));
        assertEquals(
                List.of(7L, -12L, new BigInteger("123456789012345678901234567890")),
                JsonReader.read("[7,-12,123456789012345678901234567890]"));
        assertEquals(List.of(-2500.0, 1e22), JsonReader.read("[-2.5e3,1e+22]"));
    }

    @Test
    void refusesNumbersThatWouldFillTheMemory() {
        assertThrows(IllegalArgumentException.class, () -> JsonReader.read("9".repeat(100_000)));
        assertThrows(IllegalArgumentException.class, () -> JsonReader.read("1e99999999999"));
        assertEquals(new BigDecimal("1e999"), JsonReader.read("1e999"));
    }

    @Test
    void refusesDepthThatWouldOverflowTheStack() {
        assertThrows(IllegalArgumentException.class, () -> JsonReader.read("[".repeat(1_000_000)));
    }
}
