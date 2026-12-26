package cm.linked.conformance;

import static cm.linked.conformance.Nodes.entity;
import static cm.linked.query.Linked.fields;

import cm.linked.TypedLiteral;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Booking_;
import cm.linked.fixtures.notes.Field;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.query.Condition;
import cm.linked.query.DynamicShape;
import cm.linked.query.Query;
import cm.linked.query.Row;
import cm.linked.query.ShapeType;
import java.util.List;
import java.util.function.Function;
import java.util.function.Supplier;

/** Literals of a datatype that Java has no value for. */
final class LiteralCases {

    private static final TypedLiteral CODE = TypedLiteral.of("A-1", Field.NS + "code");

    /** The name of a topic is a string here, so that it is compared with something else is written without its type. */
    private static final ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> TOPIC =
            DynamicShape.of(Topic_.SHAPE.definition());

    private LiteralCases() {}

    private static Supplier<? extends Query<?>> topics(Function<DynamicShape.Node, Condition> condition) {
        return () -> TOPIC.select(t -> t.string("name")).where(condition);
    }

    static void define(Cases cases) {
        cases.feature("values.typed-literals")
                .query("equals", topics(t -> t.value("name").eq(CODE)))
                .query("not-equals", topics(t -> t.value("name").neq(CODE)))
                .query("one-of", topics(t -> t.value("name").oneOf(CODE, "x")))
                .query(
                        "argument",
                        () -> TOPIC.select(t -> t.value("name").defaultTo(CODE).as("x")))
                .query("empty", () -> Booking_.select(b -> b.name)
                        .where(b -> b.code.eq(TypedLiteral.of("", Field.NS + "code"))))
                .query("create", () -> Booking_.create(d -> d.name("Hall").code(CODE)))
                .query(
                        "create-with-id",
                        () -> Booking_.create(d -> d.withId(entity("b2").id()).code(CODE)))
                .query("fields", () -> Booking_.select(b -> fields(b.name, b.code)))
                .query("update", () -> Booking_.update(d -> d.code(CODE)).forId(entity("b1")))
                .query("list", () -> DynamicShape.of(Article_.SHAPE.definition())
                        .update(d -> d.set("keywords", List.of(CODE, "b")))
                        .forId(entity("a1")))
                .refused("no-datatype", () -> Booking_.select(b -> b.name)
                        .where(b -> b.code.eq(TypedLiteral.of("A-1", ""))))
                .refused("other-datatype", () -> DynamicShape.of(Article_.SHAPE.definition())
                        .update(d -> d.set("title", CODE))
                        .forId(entity("a1")));
    }
}
