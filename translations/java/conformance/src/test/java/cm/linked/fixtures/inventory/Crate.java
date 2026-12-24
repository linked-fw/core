package cm.linked.fixtures.inventory;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.Set;

/** An owner without a target class. */
@LinkedShape
public interface Crate extends Shape {

    @Property(path = NS + "lid", owned = true)
    Set<Crate> lids();
}
