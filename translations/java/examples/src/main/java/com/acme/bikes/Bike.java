package com.acme.bikes;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.NodeKind;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;

/** A bike of a customer. */
@LinkedShape(targetClass = Shop.Bike)
public interface Bike extends Shape {

    @LiteralProperty(path = Shop.name, required = true)
    String name();

    @LiteralProperty(
            path = Shop.kind,
            in = {"city", "race", "cargo"})
    String kind();

    /** Any node with the class of a brand. */
    @ObjectProperty(path = Shop.brand, valueClass = Shop.Brand, nodeKind = NodeKind.IRI)
    Shape brand();
}
