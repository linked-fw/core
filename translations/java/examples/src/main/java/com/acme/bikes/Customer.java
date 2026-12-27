package com.acme.bikes;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.util.Set;

/** Someone who brings bikes. */
@LinkedShape(targetClass = Shop.Customer)
public interface Customer extends Shape {

    @LiteralProperty(path = Shop.name, required = true, minLength = 2, maxLength = 80)
    String name();

    @LiteralProperty(path = Shop.email, pattern = "^[^@\\s]+@[^@\\s]+$")
    String email();

    /** Part of the customer, and deleted with it. */
    @ObjectProperty(path = Shop.address, contains = true)
    Address address();

    @ObjectProperty(path = Shop.owns)
    Set<Bike> bikes();
}
