package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.XSD;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.Set;

@LinkedShape(targetClass = NS + "Section", dependent = true)
public interface Section extends Shape {

    @Property(path = NS + "heading", datatype = XSD.STRING, required = true)
    String heading();

    @Property(path = NS + "position")
    Integer position();

    @Property(path = NS + "subsection", owned = true)
    Set<Section> subsections();
}
