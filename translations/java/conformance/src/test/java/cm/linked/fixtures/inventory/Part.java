package cm.linked.fixtures.inventory;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;

@LinkedShape
public interface Part extends Shape {

    @Property(path = "https://example.org/field/sku")
    String sku();
}
