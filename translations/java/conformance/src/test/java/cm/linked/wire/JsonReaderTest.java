package cm.linked.wire;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The reader against Jackson. */
class JsonReaderTest {

    @ParameterizedTest
    @ValueSource(
            strings = {
                "[]",
                " [ { \"id\" : \"a\" , \"shapeHash\" : null } ,\n{} ] ",
                "{\"a\":[1.0,-2.5e3,0.0],\"b\":{\"c\":[true,false,[[]]]}}",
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

    @org.junit.jupiter.api.Test
    void refusesDepthThatWouldOverflowTheStack() {
        assertThrows(IllegalArgumentException.class, () -> JsonReader.read("[".repeat(1_000_000)));
    }
}
