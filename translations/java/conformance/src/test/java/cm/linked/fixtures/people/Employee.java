package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;

@LinkedShape(targetClass = "https://example.org/types/Employee")
public interface Employee extends Person {

    @Override
    @LiteralProperty(path = "https://example.org/props/name")
    String name();

    @Override
    @ObjectProperty(path = "https://example.org/props/bestFriend")
    Employee bestFriend();

    @LiteralProperty(path = "https://example.org/props/employeeDepartment")
    String department();
}
