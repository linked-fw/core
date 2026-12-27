package cm.linked.fixtures.inventory;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** An owner without a target class. */
@LinkedShape
public interface Crate extends Shape {

    @ObjectProperty(path = NS + "lid", contains = true)
    Set<Crate> lids();
}
