package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.ontology.Xsd;
import cm.linked.shape.Disallowed;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import java.util.Set;

@LinkedShape(name = "PressRelease", targetClass = NS + "PressRelease")
public interface PressReleaseShape extends Article {

    /** Keeps the inherited datatype and the number of values. */
    @Override
    @LiteralProperty(path = NS + "title", maxLength = 80)
    String title();

    @LiteralProperty(path = NS + "contact", datatype = Xsd.string, minCount = 1, maxCount = 3)
    Set<String> contacts();

    @Override
    @Disallowed
    String legacyId();
}
