package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.Set;

/** Empty texts: some mean something. */
@LinkedShape(targetClass = NS + "Blank", description = "")
public interface Blank extends Shape {

    @Property(path = NS + "defaults", nodeKind = NodeKind.LITERAL, defaultValue = "")
    Set<Object> defaults();

    @Property(path = NS + "has", nodeKind = NodeKind.LITERAL, hasValue = "")
    Set<Object> has();

    @Property(path = NS + "texts", nodeKind = NodeKind.LITERAL, name = "", description = "")
    Set<Object> texts();
}
