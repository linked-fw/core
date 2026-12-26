package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;

@LinkedShape(targetClass = "https://example.org/types/Dog")
public interface Dog extends Pet {

    @LiteralProperty(path = "https://example.org/props/guardDogLevel")
    Integer guardDogLevel();
}
