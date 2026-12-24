package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import java.util.Set;

/** Declares a disallowed property again, which does not allow it. */
@LinkedShape(targetClass = NS + "Reopened")
public interface Reopened extends Sealed {

    @Override
    @LiteralProperty(path = NS + "stated", maxLength = 4)
    Set<String> stated();
}
