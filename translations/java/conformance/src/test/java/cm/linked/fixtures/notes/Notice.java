package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.Set;

/** Patterns whose meaning differs between languages, and properties without a datatype. */
@LinkedShape(targetClass = NS + "Notice")
public interface Notice extends Shape {

    @Property(path = NS + "blank", pattern = "^\\s$")
    String blank();

    @Property(path = NS + "digits", pattern = "^\\d+$")
    String digits();

    @Property(path = NS + "word", pattern = "^\\w+$")
    String word();

    @Property(path = NS + "unit", pattern = "^.$")
    String unit();

    @Property(path = NS + "point", pattern = "^.$", patternFlags = "u")
    String point();

    @Property(path = NS + "dashed", pattern = "^[\\d-x]+$")
    String dashed();

    @Property(path = NS + "letter", pattern = "^[ks]$", patternFlags = "i")
    String letter();

    @Property(path = NS + "folded", pattern = "^\\w$", patternFlags = "iu")
    String folded();

    @Property(path = NS + "edge", pattern = "\\bx", patternFlags = "iu")
    String edge();

    @Property(path = NS + "line", pattern = "^ok$", patternFlags = "m")
    String line();

    @Property(path = NS + "entry")
    Set<Entry> entries();

    @Property(
            path = NS + "about",
            nodeKind = {NodeKind.IRI, NodeKind.LITERAL})
    Object about();

    @Property(path = NS + "remarks", nodeKind = NodeKind.LITERAL)
    Set<Object> remarks();

    @Property(path = NS + "subtitle", nodeKind = NodeKind.LITERAL)
    Object subtitle();
}
