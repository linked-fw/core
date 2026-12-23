package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;

@LinkedShape(targetClass = "https://example.org/types/Employee")
public interface Employee extends Person {

    @Override
    @Property(path = "https://example.org/props/name")
    String name();

    @Override
    @Property(path = "https://example.org/props/bestFriend")
    Employee bestFriend();

    @Property(path = "https://example.org/props/employeeDepartment")
    String department();
}
