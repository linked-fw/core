package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.Set;

/** Patterns that JavaScript writes in another way than they were given. */
@LinkedShape(targetClass = NS + "Patterns")
public interface Patterns extends Shape {

    @Property(path = NS + "slash", pattern = "^a/b$")
    Set<String> slash();

    @Property(path = NS + "slashEscaped", pattern = "^a\\/b$")
    Set<String> slashEscaped();

    @Property(path = NS + "slashInClass", pattern = "[[/\\]/]/\\[/")
    Set<String> slashInClass();

    @Property(path = NS + "lineEnds", pattern = "a\nb\r[\n]\u2028\u2029\t")
    Set<String> lineEnds();

    @Property(path = NS + "lineEndEscaped", pattern = "a\\\nb\\\\\n")
    Set<String> lineEndEscaped();

    @Property(path = NS + "empty", pattern = "")
    Set<String> empty();
}
