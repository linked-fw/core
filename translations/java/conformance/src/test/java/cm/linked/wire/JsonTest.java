package cm.linked.wire;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Numbers and strings are written as JSON.stringify writes them. */
class JsonTest {

    @ParameterizedTest
    @CsvSource({
        "0, 0",
        "-0.0, 0",
        "1, 1",
        "-1.5, -1.5",
        "1e20, 100000000000000000000",
        "1e21, 1e+21",
        "123456789012345680000, 123456789012345680000",
        "1.5e300, 1.5e+300",
        "0.000001, 0.000001",
        "0.0000001, 1e-7",
        "1.23e-7, 1.23e-7",
        // Doubles that Double.toString writes with a digit too many before Java 19.
        "2e23, 2e+23",
        "2.2250738585072014e-308, 2.2250738585072014e-308",
        "4.9e-324, 5e-324",
        "9007199254740993, 9007199254740992",
        "0.30000000000000004, 0.30000000000000004",
        "1.7976931348623157e308, 1.7976931348623157e+308"
    })
    void writesNumbers(double number, String json) {
        assertEquals(json, Json.write(number));
    }

    @Test
    void writesNumbersThatReadBackTheSame() {
        Random random = new Random(1);
        for (int i = 0; i < 20_000; i++) {
            double number = Double.longBitsToDouble(random.nextLong());
            if (Double.isFinite(number)) {
                assertEquals(number, Double.parseDouble(Json.write(number)));
            }
        }
    }

    @Test
    void writesEveryKindOfNumber() {
        assertEquals("0.1", Json.write(0.1f));
        assertEquals("12.5", Json.write(new BigDecimal("12.50")));
        assertEquals("9007199254740991", Json.write(9007199254740991L));
        assertEquals("100000000000000000000", Json.write(BigInteger.TEN.pow(20)));
        assertEquals("7", Json.write((byte) 7));
    }

    @Test
    void refusesNumbersThatWouldChange() {
        for (Number number : Arrays.<Number>asList(
                9007199254740993L, new BigDecimal("0.12345678901234567890"), Double.NaN, Float.POSITIVE_INFINITY)) {
            assertThrows(IllegalArgumentException.class, () -> Json.write(number), number::toString);
        }
    }

    @Test
    void escapesOnlyWhatItMust() {
        assertEquals(
                "\"\\\"\\\\/\\b\\f\\n\\r\\t\\u0001\u007f\u2028é😀\\ud83d\"",
                Json.write("\"\\/\b\f\n\r\t\u0001\u007f\u2028é😀\ud83d"));
    }

    @Test
    void keepsTheOrderOfKeys() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("b", null);
        map.put("a", true);
        assertEquals("{\"b\":null,\"a\":true}", Json.write(map));
    }
}
