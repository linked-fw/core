package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.Disallowed;
import cm.linked.shape.LinkedShape;
import java.util.Set;

@LinkedShape(targetClass = NS + "Resealed")
public interface Resealed extends Restated {

    @Override
    @Disallowed
    Set<String> unlimited();
}
