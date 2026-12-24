package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.Disallowed;
import cm.linked.shape.LinkedShape;
import java.util.List;
import java.util.Set;

/** Disallows properties, whatever they state about how many values they take. */
@LinkedShape(targetClass = NS + "Sealed")
public interface Sealed extends HalfSealed {

    @Override
    @Disallowed
    Set<String> stated();

    @Override
    @Disallowed
    Set<String> unlimited();

    @Override
    @Disallowed
    List<String> listed();

    @Override
    @Disallowed
    Set<String> narrowed();
}
