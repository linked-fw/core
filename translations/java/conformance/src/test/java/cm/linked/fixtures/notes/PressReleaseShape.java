package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.XSD;
import cm.linked.shape.Disallowed;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import java.util.Set;

@LinkedShape(name = "PressRelease", targetClass = NS + "PressRelease")
public interface PressReleaseShape extends Article {

    /** Keeps the inherited datatype and the number of values. */
    @Override
    @Property(path = NS + "title", maxLength = 80)
    String title();

    @Property(path = NS + "contact", datatype = XSD.STRING, minCount = 1, maxCount = 3)
    Set<String> contacts();

    @Override
    @Disallowed
    String legacyId();
}
