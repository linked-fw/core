package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Requires a property that is switched off. */
@LinkedShape(targetClass = NS + "Dormant")
public interface Dormant extends Shape {

    @LiteralProperty(
            path = NS + "idle",
            required = true,
            hasValue = "x",
            equals = NS + "note",
            maxLength = 9,
            deactivated = true)
    Set<String> idle();
}
