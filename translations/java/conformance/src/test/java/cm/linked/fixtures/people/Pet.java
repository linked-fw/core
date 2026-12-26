package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;

@LinkedShape(targetClass = "https://example.org/types/Pet")
public interface Pet extends Shape {

    @ObjectProperty(path = "https://example.org/props/bestFriend")
    Pet bestFriend();
}
