package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;

@LinkedShape(targetClass = NS + "Trail")
public interface IndexCard extends Shape {

    @Property(path = NS + "heading")
    String heading();
}
