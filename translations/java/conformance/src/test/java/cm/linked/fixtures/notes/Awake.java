package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.Disallowed;
import cm.linked.shape.LinkedShape;
import java.util.Set;

/** Disallows a property that is required but switched off above. */
@LinkedShape(targetClass = NS + "Awake")
public interface Awake extends Dormant {

    @Override
    @Disallowed
    Set<String> idle();
}
