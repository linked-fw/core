package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Every form of path that a stored shape can have. */
@LinkedShape(targetClass = NS + "Trail")
public interface Trail extends Shape {

    @LiteralProperty(path = "https://example.org/field/iri")
    String iri();

    @LiteralProperty(path = "field:prefixed")
    String prefixed();

    @LiteralProperty(path = "field:a/field:b")
    Set<String> sequence();

    @LiteralProperty(path = "<https://example.org/field/a>/<https://example.org/field/b>/<https://example.org/field/c>")
    Set<String> sequenceList();

    @LiteralProperty(path = "field:a|field:b/field:c")
    Set<String> alternative();

    @ObjectProperty(path = "^field:next")
    Set<Trail> previous();

    @ObjectProperty(path = "field:next*")
    Set<Trail> zeroOrMore();

    @ObjectProperty(path = "field:next+")
    Set<Trail> oneOrMore();

    @ObjectProperty(path = "field:next?")
    Set<Trail> zeroOrOne();

    @LiteralProperty(path = "(field:a|^field:b)/<https://example.org/field/c>+")
    Set<String> grouped();

    @LiteralProperty(
            path = "^<https://example.org/field/a>|(<https://example.org/field/b>/<https://example.org/field/c>)?")
    Set<String> structured();

    @LiteralProperty(path = "(<https://example.org/field/single>)", equals = NS + "iri")
    Set<String> single();

    /** Owned through a path of more than one step: no single-owner constraint. */
    @ObjectProperty(path = "<https://example.org/field/stage>/<https://example.org/field/stop>", contains = true)
    Set<Trail> stops();
}
