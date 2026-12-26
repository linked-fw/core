package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Patterns that JavaScript writes in another way than they were given. */
@LinkedShape(targetClass = NS + "Patterns")
public interface Patterns extends Shape {

    @LiteralProperty(path = NS + "slash", pattern = "^a/b$")
    Set<String> slash();

    @LiteralProperty(path = NS + "slashEscaped", pattern = "^a\\/b$")
    Set<String> slashEscaped();

    @LiteralProperty(path = NS + "slashInClass", pattern = "[[/\\]/]/\\[/")
    Set<String> slashInClass();

    @LiteralProperty(path = NS + "lineEnds", pattern = "a\nb\r[\n]\u2028\u2029\t")
    Set<String> lineEnds();

    @LiteralProperty(path = NS + "lineEndEscaped", pattern = "a\\\nb\\\\\n")
    Set<String> lineEndEscaped();

    @LiteralProperty(path = NS + "empty", pattern = "")
    Set<String> empty();
}
