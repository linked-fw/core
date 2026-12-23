package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.XSD;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.time.Instant;
import java.util.Set;

@LinkedShape(targetClass = NS + "Entry", description = "Anything with a code.", sharedTargetClass = true)
public interface Entry extends Shape {

    @Property(
            path = "field:code",
            datatype = XSD.STRING,
            required = true,
            name = "Code",
            description = "The code printed on the label.",
            pattern = "^[a-z]{2}-\\d+$",
            patternFlags = "i",
            minLength = 4,
            maxLength = 12,
            order = 1,
            group = NS + "IdentityGroup",
            displayRank = 1)
    String code();

    @Property(path = NS + "createdAt", displayHidden = true)
    Instant createdAt();

    @Property(path = NS + "remark", deactivated = true)
    Set<String> remarks();

    @Property(path = NS + "legacyId")
    String legacyId();
}
