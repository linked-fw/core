package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import java.util.Set;

@LinkedShape(targetClass = NS + "Restated")
public interface Restated extends Unsealed {

    @Override
    @Property(path = NS + "unlimited", maxCount = 5)
    Set<String> unlimited();
}
