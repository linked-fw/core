package cm.linked.fixtures.inventory;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;

@LinkedShape
public interface Part extends Shape {

    @LiteralProperty(path = "https://example.org/field/sku")
    String sku();
}
