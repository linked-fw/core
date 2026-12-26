package cm.linked.query;

import static cm.linked.fixtures.span.Spans.hull;
import static cm.linked.fixtures.span.Spans.measure;
import static cm.linked.fixtures.span.Spans.overlaps;
import static cm.linked.fixtures.span.Spans.widen;
import static cm.linked.query.Linked.fields;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.TypedLiteral;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Booking;
import cm.linked.fixtures.notes.Booking_;
import cm.linked.fixtures.notes.Field;
import cm.linked.fixtures.span.Span;
import cm.linked.storage.QueryFeature;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Function;
import org.junit.jupiter.api.Test;

/** Functions, aggregates and types of values that a package adds. */
class QueryExtensionTest {

    private static final Span SPAN = new Span(1, 5);
    private static final String JSON = "{\"@value\":\"1..5\",\"@type\":\"" + Span.DATATYPE + "\"}";
    private static final QueryFeature NEEDED = new QueryFeature("span");

    private static QueryExtension span() {
        return QueryExtension.registered().stream()
                .filter(extension -> extension.name().equals("span"))
                .findFirst()
                .orElseThrow();
    }

    /** Each place is written with the name of the extension, once, and not sent to a store without it. */
    @Test
    void isRequiredWhereverItIsCalled() {
        var names = Booking_.select(b -> b.name);
        FieldSet card = FieldSet.of(
                Booking_.SHAPE, b -> fields(measure(b.during).as("long"), Booking_.match(o -> o.during.eq(b.during))));
        for (Query<?> query : List.<Query<?>>of(
                Booking_.select(b -> hull(b.breaks).as("x")),
                Booking_.select(b -> Booking_.match().select(o -> measure(o.during))),
                Booking_.select(b -> b.during.where(d -> overlaps(d, SPAN))),
                Booking_.select(card),
                names.where(b -> Booking_.match().some(o -> overlaps(o.during, b.during))),
                names.where(b -> Booking_.match().size().gt(measure(b.during))),
                names.where(b -> b.name.strlen().oneOf(measure(b.during), Expr.val(1))),
                names.where(b -> overlaps(b.during, SPAN).not()),
                names.where(b -> Expr.ifThen(overlaps(b.during, SPAN), 1, 2).eq(1)),
                names.orderBy(b -> Booking_.match(o -> o.during.eq(b.during)).name),
                names.minus(b -> Booking_.match(o -> o.during.eq(b.during)).some()),
                names.where(b -> b.during.eq(SPAN)).count(),
                names.where(b -> b.during.eq(SPAN)).exists(),
                Booking_.deleteWhere(b -> b.during.eq(SPAN)),
                Booking_.update((d, b) -> d.during(hull(b.breaks))).forAll(),
                Booking_.update((d, b) -> d.breaks(List.of(SPAN)).during(widen(b.during, 1)))
                        .forId("urn:b"))) {
            assertTrue(query.requires().contains(NEEDED), query.toJson());
            assertTrue(query.toJson().contains("\"requires\":[\"span\"]"), query.toJson());
            FakeDataset store = FakeDataset.answering("[]").supporting(QueryFeature.ASK, QueryFeature.TRANSACTIONS);
            assertThrows(
                    UnsupportedOperationException.class,
                    () -> (query instanceof Select<?, ?> select ? select.as(Row.class) : query).exec(store));
            assertEquals(List.of(), store.sent);
        }
        // A count says nothing of what is selected or of the order.
        var count = Booking_.select(b -> measure(b.during))
                .orderBy(b -> measure(b.during))
                .count();
        assertFalse(count.requires().contains(NEEDED));
        assertFalse(count.toJson().contains("span"));
        // A store without ask gets a select, which needs the same.
        FakeDataset old = FakeDataset.answering("[]").supporting(NEEDED);
        assertFalse(names.where(b -> b.during.eq(SPAN)).exists().exec(old));
        assertTrue(old.sent.get(0).contains("\"op\":\"select\",\"requires\":[\"span\"]"), old.sent.get(0));
    }

    @Test
    void comparesAsTheExtensionSays() {
        Map<Function<Booking_.Node, Condition>, String> expected = new LinkedHashMap<>();
        expected.put(b -> b.during.eq(b.during), "[\"span.same\",{\"@path\":\"during\"},{\"@path\":\"during\"}]");
        expected.put(
                b -> widen(b.during, 1).eq(SPAN),
                "[\"span.same\",[\"span.widen\",{\"@path\":\"during\"},1]," + JSON + "]");
        expected.put(b -> b.during.neq(SPAN), "{\"during\":{\"!=\":" + JSON + "}}");
        expected.put(b -> b.during.gt(SPAN), "{\"during\":{\">\":" + JSON + "}}");
        // What is no property itself has the comparison of the core.
        expected.put(
                b -> b.during.defaultTo(SPAN).eq(SPAN),
                "[\"=\",[\"COALESCE\",{\"@path\":\"during\"}," + JSON + "]," + JSON + "]");
        expected.put(b -> b.breaks.eq(SPAN), "{\"breaks\":" + JSON + "}");
        expected.put(
                b -> Booking_.match().some(o -> o.during.eq(b.during)),
                "{\"match(Booking).some\":[\"span.same\",{\"@path\":\"during\"},{\"@path\":\"^.during\"}]}");
        expected.put(
                b -> Booking_.match().some(o -> overlaps(b.during, o.breaks)),
                "{\"match(Booking).some\":[\"span.overlaps\",{\"@path\":\"^.during\"},{\"@path\":\"breaks\"}]}");
        expected.forEach((condition, json) -> {
            String written = Booking_.select().where(condition).toJson();
            assertTrue(written.endsWith("\"where\":" + json + "}"), written);
        });
        assertTrue(DynamicShape.of(Booking_.SHAPE.definition())
                .select()
                .where(b ->
                        b.value("during").eq(SPAN).and(b.<Span>literal("during").eq(SPAN)))
                .toJson()
                .contains("{\"and\":[[\"span.same\",{\"@path\":\"during\"}," + JSON + "],[\"span.same\","));
    }

    @Test
    void groupsByAnAggregate() {
        String json = Booking_.select(
                        b -> fields(b.name.as("name"), hull(b.during).as("all")))
                .groupBy("name")
                .having("all", all -> measure(all.asLiteral(Span.class)).gt(3))
                .toJson();
        assertTrue(json.contains("\"requires\":[\"groupBy\",\"span\"]"), json);
        assertTrue(json.contains("[\">\",[\"span.measure\",[\"span.hull\",{\"@path\":\"during\"}]],3]"), json);
        // The order in which the core writes the names.
        assertTrue(
                Booking_.select(b -> fields(b.name.sharedAs("n"), b.name.min().as("min"), measure(b.during)))
                        .toJson()
                        .contains("\"requires\":[\"min\",\"span\",\"sharedNodes\"]"));
    }

    @Test
    void readsValuesOfItsType() {
        Row row = Booking_.select(b -> fields(b.during, b.breaks, hull(b.breaks).as("all")))
                .as(Row.class)
                .exec(FakeDataset.answering("[{\"id\":\"urn:b\",\"during\":" + JSON + ",\"breaks\":[" + JSON
                                + ",\"2..3\"],\"all\":{\"lexical\":\"1..5\",\"datatype\":\"" + Span.DATATYPE + "\"}}]")
                        .supporting(NEEDED))
                .get(0);
        assertEquals(SPAN, row.get("during"));
        assertEquals(SPAN, row.get("all", Span.class));
        assertEquals("1..5", row.get("all", String.class));
        assertEquals(Set.of(SPAN, new Span(2, 3)), row.getSet("breaks", Span.class));
    }

    /** One value that is wrong in the store is there as text, and does not fail the read. */
    @Test
    void keepsAMalformedValue() {
        for (String text : List.of("", "1", "a..b", "1..99999999999", "1..2..3")) {
            Row row = Booking_.select(b -> fields(b.name, b.during))
                    .as(Row.class)
                    .exec(FakeDataset.answering("[{\"id\":\"urn:b\",\"name\":\"Hall\",\"during\":\"" + text + "\"}]"))
                    .get(0);
            Booking booking = row.as(Booking.class);
            assertEquals("Hall", booking.name());
            assertEquals(TypedLiteral.of(text, Span.DATATYPE), row.get("during", TypedLiteral.class));
            assertThrows(AnswerException.class, booking::during);
        }
    }

    @Test
    void refusesWhatItDoesNotHave() {
        QueryExtension span = span();
        for (Consumer<Booking_.Node> wrong : List.<Consumer<Booking_.Node>>of(
                b -> span.call("hull", b.during),
                b -> span.call("other", b.during),
                b -> span.call("measure", null),
                b -> span.call("widen", b.during, (Object) null),
                b -> span.aggregate("measure", b.breaks),
                b -> span.aggregate("hull", null),
                b -> span.call("widen", b.during, new Object()))) {
            Booking_.select(b -> {
                assertThrows(IllegalArgumentException.class, () -> wrong.accept(b));
                return b.name;
            });
        }
        assertThrows(IllegalArgumentException.class, () -> Booking_.create(d -> d.during(widen(Expr.val(SPAN), 1)))
                .toJson());
        assertThrows(IllegalArgumentException.class, () -> QueryExtension.named("other")
                .value(Span.class, "https://example.org/field/other", Span::parse, "same")
                .register());
    }

    @Test
    void isReplacedByOneWithItsName() {
        String datatype = Field.NS + "replaced";
        QueryExtension.named("replaced")
                .value(Span.class, datatype, text -> null)
                .register();
        assertEquals(TypedLiteral.of("1..5", datatype), QueryExtension.literal("1..5", datatype));
        QueryExtension second = QueryExtension.named("replaced")
                .value(Span.class, datatype, Span::parse)
                .register();
        assertEquals(SPAN, QueryExtension.literal("1..5", datatype));
        assertTrue(QueryExtension.registered().contains(second));
        assertEquals(
                1,
                QueryExtension.registered().stream()
                        .filter(one -> one.name().equals("replaced"))
                        .count());
        QueryExtension.named("replaced").register();
        assertEquals(TypedLiteral.of("1..5", datatype), QueryExtension.literal("1..5", datatype));
    }

    @Test
    void takesNoOtherTypeOfValue() {
        // The datatype of a property belongs to it, and a list takes any literal.
        assertTrue(DynamicShape.of(Article_.SHAPE.definition())
                .update(d -> d.set("keywords", List.of(SPAN)))
                .forId("urn:a")
                .toJson()
                .contains("{\"@list\":[" + JSON + "]}"));
        assertThrows(IllegalArgumentException.class, () -> DynamicShape.of(Article_.SHAPE.definition())
                .update(d -> d.set("title", SPAN))
                .forId("urn:a")
                .toJson());
    }
}
