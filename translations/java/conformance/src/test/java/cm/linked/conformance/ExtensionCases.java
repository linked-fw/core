package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.fixtures.span.Spans.hull;
import static cm.linked.fixtures.span.Spans.measure;
import static cm.linked.fixtures.span.Spans.overlaps;
import static cm.linked.fixtures.span.Spans.widen;
import static cm.linked.query.Linked.fields;

import cm.linked.fixtures.notes.Booking;
import cm.linked.fixtures.notes.Booking_;
import cm.linked.fixtures.notes.Field;
import cm.linked.fixtures.span.Span;
import cm.linked.query.Condition;
import cm.linked.query.Expr;
import cm.linked.query.Query;
import cm.linked.query.QueryExtension;
import cm.linked.query.Select;
import cm.linked.query.Selection;
import java.util.function.Function;
import java.util.function.Supplier;

/** Functions, aggregates and values of an extension. */
final class ExtensionCases {

    private static final Span SPAN = new Span(1, 5);

    private ExtensionCases() {}

    private static Select<Booking, Booking_.Node> names() {
        return Booking_.select(b -> b.name);
    }

    private static Supplier<? extends Query<?>> of(Function<Booking_.Node, Selection> selection) {
        return () -> Booking_.select(selection);
    }

    private static Supplier<? extends Query<?>> where(Function<Booking_.Node, Condition> condition) {
        return () -> names().where(condition);
    }

    static void define(Cases cases) {
        calls(cases.feature("extensions.calls"));
        registration(cases.feature("extensions.register"));
    }

    private static void calls(Cases cases) {
        cases.query("field", of(b -> measure(b.during).as("long")))
                .query("chain", of(b -> measure(widen(b.during, 2)).round().as("long")))
                .query("condition", where(b -> overlaps(b.during, SPAN)))
                .query("comparison", where(b -> measure(b.during).gt(3)))
                .query("equals", where(b -> b.during.eq(SPAN)))
                .query("path-argument", where(b -> overlaps(b.during, b.during)))
                .query("aggregate", of(b -> hull(b.breaks).as("all")))
                .doesNotCompile(
                        "set-method",
                        "a function takes one value, and a set is none",
                        "Booking_.select(b -> Spans.measure(b.breaks))",
                        "TypedSetPath<Span> cannot be converted to TypedExpression<Span>")
                .query("grouped", () -> Booking_.select(b -> fields(
                                b.name.as("name"),
                                hull(b.during).as("all"),
                                Expr.count().as("n")))
                        .groupBy("name"))
                .query("sort", () -> names().orderBy(b -> measure(b.during)))
                .query("minus", () -> names().minus(b -> overlaps(b.during, SPAN)))
                .query("match", of(b -> Booking_.match(o -> overlaps(o.during, b.during))
                        .select(o -> o.name)
                        .as("others")))
                .query(
                        "with-min",
                        of(b -> fields(
                                b.name.min().as("first"), measure(b.during).as("long"))))
                .query("value-only", of(b -> fields(b.name, b.during)))
                .query("count", () -> names().where(b -> overlaps(b.during, SPAN))
                        .count())
                .query("ask", () -> names().where(b -> overlaps(b.during, SPAN)).exists())
                .query(
                        "create",
                        () -> Booking_.create(d -> d.name("Hall").during(SPAN).breaks(new Span(2, 3))))
                .query("update", () -> Booking_.update((d, b) -> d.during(widen(b.during, 1)))
                        .forId(entity("b1")))
                .query("update-where", () -> Booking_.update(d -> d.name("Hall"))
                        .where(b -> measure(b.during).gt(3)))
                .query("upsert", () -> Booking_.upsert((d, b) -> d.during(widen(b.during, 1)))
                        .forId(entity("b1")))
                .query(
                        "transaction",
                        () -> Booking_.deleteWhere(b -> measure(b.during).gt(3)).inTransaction("tx-1"))
                .query(
                        "delete",
                        () -> Booking_.deleteWhere(b -> measure(b.during).gt(3)));
    }

    private static void registration(Cases cases) {
        cases.unregistered("name", () -> QueryExtension.named("Span2"))
                .unregistered("name-dash", () -> QueryExtension.named("time-span"))
                .unregistered("name-of-core", () -> QueryExtension.named("min"))
                .unregistered("member", () -> other().function("a.b", Field.NS + "x"))
                .unregistered("member-twice", () -> other().function("x", Field.NS + "x")
                        .aggregate("x", Field.NS + "y"))
                .unregistered("relative-iri", () -> other().function("x", "x"))
                .unregistered("datatype-taken", () -> other().value(Span.class, Span.DATATYPE, Span::parse));
    }

    private static QueryExtension.Builder other() {
        return QueryExtension.named("other");
    }
}
