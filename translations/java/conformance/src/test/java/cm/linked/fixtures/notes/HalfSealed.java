package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import java.util.Set;

@LinkedShape(targetClass = NS + "HalfSealed")
public interface HalfSealed extends Unsealed {

    @Override
    @LiteralProperty(path = NS + "narrowed", maxLength = 9)
    Set<String> narrowed();
}
