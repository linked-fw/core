package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.List;
import java.util.Set;

@LinkedShape(targetClass = NS + "Unsealed")
public interface Unsealed extends Shape {

    @Property(path = NS + "stated", maxCount = 3)
    Set<String> stated();

    @Property(path = NS + "unlimited")
    Set<String> unlimited();

    @Property(path = NS + "listed")
    List<String> listed();

    @Property(path = NS + "narrowed", maxCount = 2)
    Set<String> narrowed();
}
