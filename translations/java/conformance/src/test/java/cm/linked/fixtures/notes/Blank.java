package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Empty texts: some mean something. */
@LinkedShape(targetClass = NS + "Blank", description = "")
public interface Blank extends Shape {

    @LiteralProperty(path = NS + "defaults", defaultValue = "")
    Set<Object> defaults();

    @LiteralProperty(path = NS + "has", hasValue = "")
    Set<Object> has();

    @LiteralProperty(path = NS + "texts", name = "", description = "")
    Set<Object> texts();
}
