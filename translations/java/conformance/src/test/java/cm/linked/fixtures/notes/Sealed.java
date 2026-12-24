package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.Disallowed;
import cm.linked.shape.LinkedShape;
import java.util.List;
import java.util.Set;

/** Disallows properties, of which only the first states how many values it takes. */
@LinkedShape(targetClass = NS + "Sealed")
public interface Sealed extends HalfSealed {

    @Override
    @Disallowed
    Set<String> stated();

    @Override
    @Disallowed
    @SuppressWarnings("linked")
    Set<String> unlimited();

    @Override
    @Disallowed
    @SuppressWarnings("linked")
    List<String> listed();

    @Override
    @Disallowed
    @SuppressWarnings("linked")
    Set<String> narrowed();
}
