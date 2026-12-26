package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.TypedLiteral;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Has literals of datatypes that this library does not know. */
@LinkedShape(targetClass = NS + "Booking")
public interface Booking extends Shape {

    @LiteralProperty(path = NS + "name")
    String name();

    @LiteralProperty(path = NS + "during", datatype = NS + "span")
    TypedLiteral during();

    @LiteralProperty(path = NS + "break", datatype = NS + "span")
    Set<TypedLiteral> breaks();

    @LiteralProperty(path = NS + "bookingCode", datatype = NS + "code")
    TypedLiteral code();
}
