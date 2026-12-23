package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;

@LinkedShape(targetClass = "https://example.org/types/Dog")
public interface Dog extends Pet {

    @Property(path = "https://example.org/props/guardDogLevel")
    Integer guardDogLevel();
}
