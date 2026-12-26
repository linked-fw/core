package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.util.Set;

@LinkedShape(targetClass = NS + "Route")
public interface Route extends Shape {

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
    Set<Route> previous();

    @ObjectProperty(path = "field:next*")
    Set<Route> zeroOrMore();

    @ObjectProperty(path = "field:next+")
    Set<Route> oneOrMore();

    @ObjectProperty(path = "field:next?")
    Set<Route> zeroOrOne();

    @ObjectProperty(path = "!(field:next|^field:next)")
    Set<Route> negated();

    @LiteralProperty(path = "(field:a|^field:b)/<https://example.org/field/c>+")
    Set<String> grouped();

    @LiteralProperty(path = "<urn:field:d>")
    String bracketed();

    @LiteralProperty(
            path = "^<https://example.org/field/a>|(<https://example.org/field/b>/<https://example.org/field/c>)?")
    Set<String> structured();

    /** The values must equal those of another property. */
    @LiteralProperty(path = NS + "alias", equals = NS + "iri")
    Set<String> aliases();
}
