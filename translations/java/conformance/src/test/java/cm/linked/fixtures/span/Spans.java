package cm.linked.fixtures.span;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.query.BooleanExpression;
import cm.linked.query.NumberExpression;
import cm.linked.query.Operand;
import cm.linked.query.QueryExtension;
import cm.linked.query.QueryExtensionProvider;
import cm.linked.query.TypedExpression;

/** The query extension of the contract. It stands for any package that adds functions and a type of value. */
public final class Spans implements QueryExtensionProvider {

    private static final QueryExtension SPAN = QueryExtension.named("span")
            .function("overlaps", NS + "overlaps")
            .function("measure", NS + "measure", NS + "whole")
            .function("widen", NS + "widen")
            .function("same", NS + "same")
            .aggregate("hull", NS + "hull")
            .value(Span.class, Span.DATATYPE, Span::parse, "same")
            .register();

    /** For the service loader. */
    public Spans() {}

    @Override
    public QueryExtension extension() {
        return SPAN;
    }

    /** How many numbers a span has. */
    public static NumberExpression measure(TypedExpression<Span> span) {
        return SPAN.call("measure", span).asNumber();
    }

    /** The span with so many more numbers at each end. */
    public static TypedExpression<Span> widen(TypedExpression<Span> span, int by) {
        return SPAN.call("widen", span, by).asLiteral(Span.class);
    }

    /** Whether two spans have a number in common. */
    public static BooleanExpression overlaps(TypedExpression<Span> span, Span other) {
        return SPAN.call("overlaps", span, other).asBoolean();
    }

    /** Whether two spans have a number in common. */
    public static BooleanExpression overlaps(TypedExpression<Span> span, Operand<TypedExpression<Span>> other) {
        return SPAN.call("overlaps", span, other).asBoolean();
    }

    /** The smallest span that holds all of these. */
    public static TypedExpression<Span> hull(Operand<TypedExpression<Span>> spans) {
        return SPAN.aggregate("hull", spans).asLiteral(Span.class);
    }
}
