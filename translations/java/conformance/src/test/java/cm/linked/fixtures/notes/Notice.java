package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedProperty;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.NodeKind;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Patterns whose meaning differs between languages, and properties without a datatype. */
@LinkedShape(targetClass = NS + "Notice")
public interface Notice extends Shape {

    @LiteralProperty(path = NS + "blank", pattern = "^\\s$")
    String blank();

    @LiteralProperty(path = NS + "digits", pattern = "^\\d+$")
    String digits();

    @LiteralProperty(path = NS + "word", pattern = "^\\w+$")
    String word();

    @LiteralProperty(path = NS + "unit", pattern = "^.$")
    String unit();

    @LiteralProperty(path = NS + "point", pattern = "^.$", patternFlags = "u")
    String point();

    @LiteralProperty(path = NS + "dashed", pattern = "^[\\d-x]+$")
    String dashed();

    @LiteralProperty(path = NS + "letter", pattern = "^[ks]$", patternFlags = "i")
    String letter();

    @LiteralProperty(path = NS + "folded", pattern = "^\\w$", patternFlags = "iu")
    String folded();

    @LiteralProperty(path = NS + "edge", pattern = "\\bx", patternFlags = "iu")
    String edge();

    @LiteralProperty(path = NS + "line", pattern = "^ok$", patternFlags = "m")
    String line();

    @ObjectProperty(path = NS + "entry")
    Set<Entry> entries();

    @LinkedProperty(
            path = NS + "about",
            nodeKind = {NodeKind.IRI, NodeKind.LITERAL})
    Object about();

    @LiteralProperty(path = NS + "remarks")
    Set<Object> remarks();

    @LiteralProperty(path = NS + "subtitle")
    Object subtitle();
}
