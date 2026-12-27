package com.acme.bikes;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;

/** Where a customer lives. */
@LinkedShape(targetClass = Shop.Address)
public interface Address extends Shape {

    @LiteralProperty(path = Shop.street, required = true)
    String street();

    @LiteralProperty(path = Shop.postcode, required = true, pattern = "^\\d{4} [A-Z]{2}$")
    String postcode();
}
