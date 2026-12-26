package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.TypedLiteral;
import cm.linked.fixtures.span.Span;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Has literals of a datatype of the extension {@code span}, and of one that nobody knows. */
@LinkedShape(targetClass = NS + "Booking")
public interface Booking extends Shape {

    @LiteralProperty(path = NS + "name")
    String name();

    @LiteralProperty(path = NS + "during", datatype = Span.DATATYPE)
    Span during();

    @LiteralProperty(path = NS + "break", datatype = Span.DATATYPE)
    Set<Span> breaks();

    @LiteralProperty(path = NS + "bookingCode", datatype = NS + "code")
    TypedLiteral code();
}
