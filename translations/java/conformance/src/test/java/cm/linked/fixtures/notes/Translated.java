package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Languages, and the flags of a pattern that SHACL has. */
@LinkedShape(targetClass = NS + "Translated")
public interface Translated extends Shape {

    @LiteralProperty(
            path = NS + "title",
            languageIn = {"nl", "en-GB"},
            uniqueLang = true)
    Set<Object> title();

    @LiteralProperty(path = NS + "code", pattern = "^a.b$", patternFlags = "sgmi")
    Set<Object> code();
}
