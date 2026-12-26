package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.util.List;
import java.util.Set;

@LinkedShape(targetClass = NS + "Unsealed")
public interface Unsealed extends Shape {

    @LiteralProperty(path = NS + "stated", maxCount = 3)
    Set<String> stated();

    @LiteralProperty(path = NS + "unlimited")
    Set<String> unlimited();

    @LiteralProperty(path = NS + "listed")
    List<String> listed();

    @LiteralProperty(path = NS + "narrowed", maxCount = 2)
    Set<String> narrowed();
}
