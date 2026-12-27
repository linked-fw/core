package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.fixtures.notes.Field.field;

import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Entry_;
import cm.linked.fixtures.notes.Notice_;
import cm.linked.fixtures.notes.PressReleaseShape_;
import cm.linked.fixtures.notes.Section_;
import cm.linked.fixtures.people.Metric_;
import cm.linked.fixtures.people.Person_;
import cm.linked.query.Context;
import cm.linked.query.Expr;
import cm.linked.query.Query;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.function.Supplier;

/** The {@code values.*} and {@code validation} features: how values are written, and which are refused. */
final class ValueCases {

    private ValueCases() {}

    private static Supplier<? extends Query<?>> person(Function<Person_.Data, Person_.Data> person) {
        return () -> Person_.create(person);
    }

    private static Supplier<? extends Query<?>> named(String name) {
        return person(p -> p.name(name));
    }

    private static Supplier<? extends Query<?>> born(String instant) {
        return person(p -> p.birthDate(Instant.parse(instant)));
    }

    private static Supplier<? extends Query<?>> metric(Function<Metric_.Data, Metric_.Data> metric) {
        return () -> Metric_.create(metric);
    }

    private static Supplier<? extends Query<?>> article(Function<Article_.Data, Article_.Data> changes) {
        return () -> Article_.update(changes).forId(entity("a1"));
    }

    private static Supplier<? extends Query<?>> release(
            Function<PressReleaseShape_.Data, PressReleaseShape_.Data> changes) {
        return () -> PressReleaseShape_.update(changes).forId(entity("r1"));
    }

    static void define(Cases cases) {
        cases.feature("values.booleans")
                .query("true", person(p -> p.isRealPerson(true)))
                .query("false", person(p -> p.isRealPerson(false)));
        dates(cases.feature("values.dates"));
        numbers(cases.feature("values.numbers"));
        strings(cases.feature("values.strings"));
        validation(cases.feature("validation"));
        patterns(cases.feature("validation.patterns"));
    }

    private static void dates(Cases cases) {
        cases.query("midnight", born("2020-01-01T00:00:00Z"))
                .query("milliseconds", born("2020-02-29T23:59:59.007Z"))
                .query(
                        "offset",
                        person(p -> p.birthDate(OffsetDateTime.parse("2020-01-01T00:30:00+02:00")
                                .toInstant())))
                .query("before-epoch", born("1899-12-31T12:00:00Z"))
                .query("early-year", born("0099-03-01T00:00:00Z"))
                .query("date-only-datatype", metric(m -> m.joinedOn(LocalDate.of(2024, 12, 31))))
                .query("date-only-with-time", metric(m -> m.set("joinedOn", Instant.parse("2024-12-31T14:30:00Z"))))
                .query("time", article(a -> a.embargo("14:30:00.250Z")));
    }

    private static void numbers(Cases cases) {
        cases.query("integer", metric(m -> m.count(1).score(1.0)))
                .query("negative", metric(m -> m.count(-17).score(-0.25)))
                .query("decimal", metric(m -> m.score(0.1).rating(3.141592653589793)))
                .query("sum", metric(m -> m.score(0.1 + 0.2)))
                .query("large", metric(m -> m.rating(100000000000000000000.0).score(123456789012345680000.0)))
                .query("exponent", metric(m -> m.rating(1e21).score(1.5e300)))
                .query("small", metric(m -> m.rating(0.000001).score(0.00000123)))
                .query("small-exponent", metric(m -> m.rating(1e-7).score(1.5e-10)))
                .query("negative-zero", metric(m -> m.score(-0.0)))
                .query("max-safe", metric(m -> m.views(9007199254740991L)))
                .query("where", () -> Metric_.select(m -> m.count)
                        .where(m -> m.rating.gt(1e21).and(m.score.lt(1e-7))))
                .query("double-extremes", metric(m -> m.rating(Double.MAX_VALUE).score(Double.MIN_VALUE)));
    }

    private static void strings(Cases cases) {
        cases.query("quotes", named("Say \"hi\" \\ bye"))
                .query("control", named("a\nb\tc\rd\be\ff\0g\u001fh\u007fi"))
                .query("unicode", person(p -> p.name("Zoë Größe 日本語 ñ").hobby("🎻🧗🏽")))
                .query("line-separators", named("a\u2028b\u2029c"))
                .query("slash-html", named("</script> & <b>'x'</b>"))
                .query("lone-surrogate", named("a\ud83dz"))
                .query("empty", named(""))
                .query("where", () -> Person_.select(p -> p.name).where(p -> p.name.eq("\"Zoë\"\n")))
                .query("looks-like-iri", named("https://example.org/x"))
                .query("looks-like-tag", named("@id"));
    }

    private static void patterns(Cases cases) {
        cases.query("blank-no-break", notice(n -> n.blank("\u00a0")))
                .query("blank-byte-order-mark", notice(n -> n.blank("\ufeff")))
                .query("blank-line-separator", notice(n -> n.blank("\u2028")))
                .refused("blank-next-line", notice(n -> n.blank("\u0085")))
                .refused("blank-separator", notice(n -> n.blank("\34")))
                .refused("digits", notice(n -> n.digits("\u0663")))
                .refused("digits-line-end", notice(n -> n.digits("12\n")))
                .refused("word", notice(n -> n.word("\u00e9")))
                .refused("unit", notice(n -> n.unit("🎻")))
                .query("unit-next-line", notice(n -> n.unit("\u0085")))
                .refused("unit-line-separator", notice(n -> n.unit("\u2028")))
                .refused("unit-return", notice(n -> n.unit("\r")))
                .query("point", notice(n -> n.point("🎻")))
                .query("dashed", notice(n -> n.dashed("1-x")))
                .refused("dashed-other", notice(n -> n.dashed("a")))
                .query("letter", notice(n -> n.letter("S")))
                .refused("letter-kelvin", notice(n -> n.letter("\u212a")))
                .refused("letter-long-s", notice(n -> n.letter("\u017f")))
                .query("folded-long-s", notice(n -> n.folded("\u017f")))
                .query("folded-kelvin", notice(n -> n.folded("\u212a")))
                .refused("folded-other", notice(n -> n.folded("\u00e9")))
                .refused("edge-long-s", notice(n -> n.edge("\u017fx")))
                .query("edge-other", notice(n -> n.edge("\u00e9x")))
                .query("line", notice(n -> n.line("no\u2028ok")))
                .refused("line-other", notice(n -> n.line("nok")));
    }

    private static Supplier<? extends Query<?>> notice(Function<Notice_.Data, Notice_.Data> data) {
        return () -> Notice_.create(data);
    }

    private static void validation(Cases cases) {
        cases.refused("missing-required", () -> Section_.create(s -> s.position(1)))
                .refused(
                        "nested-required",
                        () -> Article_.create(a -> a.code("NL-1").title("x").sections(s -> s.position(1))))
                .refused("null-required", () -> Section_.update(s -> s.heading((String) null))
                        .forId(entity("s1")))
                .query("nested-required-update", article(a -> a.sections(s -> s.position(1))))
                .refused("too-many", person(p -> p.set("name", List.of("a", "b"))))
                .refused("disallowed", release(r -> r.set("legacyId", "x")))
                .refused("literal-for-relation", person(p -> p.set("bestFriend", "Moa")))
                .refused("node-for-literal", person(p -> p.set("name", entity("p1"))))
                .refused("string-for-integer", metric(m -> m.set("count", "1")))
                .refused("fraction-for-integer", metric(m -> m.set("count", 1.5)))
                .refused("fraction-for-long", metric(m -> m.set("views", 1.5)))
                .refused("string-for-date", person(p -> p.set("birthDate", "2020-01-01")))
                .refused("string-for-boolean", person(p -> p.set("isRealPerson", "true")))
                .refused("number-for-string", article(a -> a.set("title", 1)))
                .refused("nan", metric(m -> m.score(Double.NaN)))
                .refused("infinity", metric(m -> m.rating(Double.POSITIVE_INFINITY)))
                .refused("bad-time", article(a -> a.embargo("25:00:00")))
                .refused("min-inclusive", article(a -> a.rating(-1)))
                .refused("max-inclusive", article(a -> a.rating(5.1)))
                .refused("min-exclusive", article(a -> a.wordCount(0)))
                .refused("max-exclusive", article(a -> a.wordCount(1_000_000)))
                .refused("min-length", article(a -> a.title("")))
                .refused("max-length", release(r -> r.title("x".repeat(81))))
                .refused("pattern", () -> Entry_.update(e -> e.code("NL12")).forId(entity("e1")))
                .refused("in", article(a -> a.status("lost")))
                .refused("in-node", article(a -> a.license(field("GPL"))))
                .refused("added-value", () -> Person_.update(
                                p -> p.set("nickNames", Map.of("add", List.of(entity("p1")))))
                        .forId(entity("p1")))
                .query("bounds", article(a -> a.rating(5).wordCount(1)))
                .query("pattern-flags", () -> Entry_.update(e -> e.code("nl-12"))
                        .forId(entity("e1")))
                .query("deactivated", article(a -> a.set("remarks", List.of(entity("p1")))))
                .query("undefined-required", () -> Section_.update(s -> s.forceUnset("heading"))
                        .forId(entity("s1")))
                .query(
                        "undefined-required-create",
                        () -> Section_.create(s -> s.forceUnset("heading").position(1)))
                .query("mixed-kind", article(a -> a.sources("x", entity("p1"))))
                .query("equals-not-checked", article(a -> a.publishedOn(LocalDate.of(2024, 1, 2))
                        .updatedAt(Instant.parse("2024-01-01T00:00:00Z"))))
                .refused("deep", () -> {
                    Person_.Data person = Person_.data().set("isRealPerson", "true");
                    for (int level = 0; level < 11; level++) {
                        person = Person_.data().bestFriend(person);
                    }
                    return Person_.create(person);
                })
                .refused("disallowed-computed", () -> PressReleaseShape_.update(r -> r.set("legacyId", Expr.now()))
                        .forId(entity("r1")))
                .refused("disallowed-context", () -> PressReleaseShape_.update(
                                r -> r.set("legacyId", Context.named("user")))
                        .forId(entity("r1")));
    }
}
