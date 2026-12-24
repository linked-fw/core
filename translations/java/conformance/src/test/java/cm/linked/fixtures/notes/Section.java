package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.util.Set;

@LinkedShape(targetClass = NS + "Section", dependent = true)
public interface Section extends Shape {

    @LiteralProperty(path = NS + "heading", datatype = Xsd.string, required = true)
    String heading();

    @LiteralProperty(path = NS + "position")
    Integer position();

    @ObjectProperty(path = NS + "subsection", contains = true)
    Set<Section> subsections();
}
