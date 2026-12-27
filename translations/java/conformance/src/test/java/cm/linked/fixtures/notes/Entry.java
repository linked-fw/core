package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.time.Instant;
import java.util.Set;

@LinkedShape(targetClass = NS + "Entry", description = "Anything with a code.", sharedTargetClass = true)
public interface Entry extends Shape {

    @LiteralProperty(
            path = "field:code",
            datatype = Xsd.string,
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

    @LiteralProperty(path = NS + "createdAt", displayHidden = true)
    Instant createdAt();

    @LiteralProperty(path = NS + "remark", deactivated = true)
    Set<String> remarks();

    @LiteralProperty(path = NS + "legacyId")
    String legacyId();
}
