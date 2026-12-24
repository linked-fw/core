package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import java.util.Set;

@LinkedShape(targetClass = NS + "HalfSealed")
public interface HalfSealed extends Unsealed {

    @Override
    @Property(path = NS + "narrowed", maxLength = 9)
    Set<String> narrowed();
}
