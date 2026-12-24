package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.Set;

/** Every form of path that a stored shape can have. */
@LinkedShape(targetClass = NS + "Trail")
public interface Trail extends Shape {

    @Property(path = "https://example.org/field/iri")
    String iri();

    @Property(path = "field:prefixed")
    String prefixed();

    @Property(path = "field:a/field:b")
    Set<String> sequence();

    @Property(path = "<https://example.org/field/a>/<https://example.org/field/b>/<https://example.org/field/c>")
    Set<String> sequenceList();

    @Property(path = "field:a|field:b/field:c")
    Set<String> alternative();

    @Property(path = "^field:next")
    Set<Trail> previous();

    @Property(path = "field:next*")
    Set<Trail> zeroOrMore();

    @Property(path = "field:next+")
    Set<Trail> oneOrMore();

    @Property(path = "field:next?")
    Set<Trail> zeroOrOne();

    @Property(path = "(field:a|^field:b)/<https://example.org/field/c>+")
    Set<String> grouped();

    @Property(path = "^<https://example.org/field/a>|(<https://example.org/field/b>/<https://example.org/field/c>)?")
    Set<String> structured();

    @Property(path = "(<https://example.org/field/single>)", equalTo = NS + "iri")
    Set<String> single();

    /** Owned through a path of more than one step: no single-owner constraint. */
    @Property(path = "<https://example.org/field/stage>/<https://example.org/field/stop>", owned = true)
    Set<Trail> stops();
}
