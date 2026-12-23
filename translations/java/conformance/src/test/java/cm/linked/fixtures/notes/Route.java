package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.Set;

@LinkedShape(targetClass = NS + "Route")
public interface Route extends Shape {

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
    Set<Route> previous();

    @Property(path = "field:next*")
    Set<Route> zeroOrMore();

    @Property(path = "field:next+")
    Set<Route> oneOrMore();

    @Property(path = "field:next?")
    Set<Route> zeroOrOne();

    @Property(path = "!(field:next|^field:next)")
    Set<Route> negated();

    @Property(path = "(field:a|^field:b)/<https://example.org/field/c>+")
    Set<String> grouped();

    @Property(path = "<urn:field:d>")
    String bracketed();

    @Property(path = "^<https://example.org/field/a>|(<https://example.org/field/b>/<https://example.org/field/c>)?")
    Set<String> structured();

    /** The values must equal those of another property. */
    @Property(path = NS + "alias", equalTo = NS + "iri")
    Set<String> aliases();
}
