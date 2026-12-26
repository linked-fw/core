package cm.linked.query;

import static cm.linked.query.Linked.fields;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.TypedLiteral;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.notes.Booking;
import cm.linked.fixtures.notes.Booking_;
import cm.linked.fixtures.notes.Field;
import cm.linked.fixtures.people.Person_;
import cm.linked.shape.PropertyDefinition;
import java.util.Set;
import java.util.function.Consumer;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Literals of a datatype that Java has no value for. */
class TypedLiteralTest {

    private static final String CODE = Field.NS + "code";
    private static final TypedLiteral A1 = TypedLiteral.of("A-1", CODE);
    private static final String JSON = "{\"@value\":\"A-1\",\"@type\":\"" + CODE + "\"}";

    private static Row read(String values) {
        return Booking_.select(b -> fields(b.name, b.code, b.breaks))
                .as(Row.class)
                .exec(FakeDataset.answering("[{\"id\":\"urn:b\"," + values + "}]"))
                .get(0);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "{\"lexical\":\"A-1\",\"datatype\":\"https://example.org/field/code\"}",
                "{\"@value\":\"A-1\",\"@type\":\"https://example.org/field/code\"}",
                "\"A-1\""
            })
    void readsEveryFormOfAnAnswer(String value) {
        Row row = read("\"name\":\"Hall\",\"code\":" + value + ",\"breaks\":[" + value + "]");
        assertEquals(A1, row.get("code"));
        assertEquals(A1, row.get("code", TypedLiteral.class));
        assertEquals("A-1", row.get("code", String.class));
        assertEquals(
                "A-1",
                row.getSet("breaks", TypedLiteral.class).iterator().next().text());
        Booking booking = row.as(Booking.class);
        assertEquals(A1, booking.code());
        assertEquals(1, booking.breaks().size());
    }

    @Test
    void readsAComputedValue() {
        Row row = Booking_.select(b -> b.code.defaultTo(A1).as("x"))
                .as(Row.class)
                .exec(FakeDataset.answering("[{\"id\":\"urn:b\",\"x\":" + JSON + "}]"))
                .get(0);
        assertEquals(A1, row.get("x"));
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "\"code\":{\"@value\":3,\"@type\":\"urn:d\"}",
                "\"code\":{\"@value\":\"x\"}",
                "\"code\":{\"@value\":\"x\",\"@type\":\"\"}",
                "\"code\":{\"lexical\":\"x\",\"datatype\":[]}",
            })
    void refusesAMalformedLiteral(String values) {
        assertThrows(AnswerException.class, () -> read(values));
    }

    @Test
    void keepsToTheDatatypesOfXsd() {
        FakeDataset wrong = FakeDataset.answering("[{\"id\":\"urn:p\",\"isRealPerson\":" + JSON + "}]");
        assertThrows(
                AnswerException.class,
                () -> Person_.select(p -> p.isRealPerson).as(Row.class).exec(wrong));
    }

    @Test
    void writesItWhereverAValueStands() {
        assertEquals(
                5,
                Booking_.select(b -> b.code.where(c -> c.neq(A1)))
                        .where(b -> b.code.gt(A1).or(b.code.oneOf(A1)).or(b.breaks.eq(A1)))
                        .toJson()
                        .split("@value")
                        .length);
        String moved = Booking_.select()
                .where(b -> Booking_.match().some(o -> o.code.eq(b.code).and(b.code.neq(A1))))
                .toJson();
        assertTrue(moved.contains("\"code\":{\"@path\":\"^.code\"}") && moved.contains("\"!=\":" + JSON), moved);
        String written = Booking_.update(
                        (d, old) -> d.code(old.code.defaultTo(A1)).breaks(Set.of(A1)))
                .forAll()
                .toJson();
        assertTrue(written.contains("[\"COALESCE\",{\"@path\":\"code\"}," + JSON + "]"), written);
        assertTrue(written.contains("{\"@list\":[" + JSON + "]}"), written);
    }

    /** The text of a type of someone else is read once, and what it says then is checked. */
    @Test
    void checksTheTypesOfOthers() {
        record Broken(String text, String datatype) implements TypedLiteral {}
        for (Broken broken :
                new Broken[] {new Broken(null, CODE), new Broken("x", null), new Broken("x", ""), new Broken(null, null)
                }) {
            assertThrows(
                    IllegalArgumentException.class,
                    () -> Booking_.select().where(b -> b.code.eq(broken)).toJson());
            assertThrows(IllegalArgumentException.class, () -> Booking_.create(d -> d.code(broken))
                    .toJson());
        }
        assertTrue(Booking_.create(d -> d.code(new Broken("a b:c", "ex:d")))
                .toJson()
                .contains("{\"@value\":\"a b:c\",\"@type\":\"ex:d\"}"));
    }

    @Test
    void isNoOptionOfAProperty() {
        Stream.<Consumer<PropertyDefinition.Builder>>of(
                        b -> b.in("x", A1), b -> b.hasValue(A1), b -> b.defaultValue(A1))
                .forEach(option -> assertThrows(
                        IllegalArgumentException.class, () -> option.accept(PropertyDefinition.literal("x"))));
    }
}
