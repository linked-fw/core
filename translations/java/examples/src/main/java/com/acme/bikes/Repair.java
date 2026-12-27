package com.acme.bikes;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.time.LocalDate;

/** Work on a bike, kept in the database of the workshop. */
@LinkedShape(targetClass = Shop.Repair)
public interface Repair extends Shape {

    @ObjectProperty(path = Shop.bike, required = true)
    Bike bike();

    @LiteralProperty(path = Shop.minutes, required = true, minInclusive = 5, maxInclusive = 480)
    int minutes();

    @LiteralProperty(path = Shop.finishedOn)
    LocalDate finishedOn();
}
