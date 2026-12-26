package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.time.Instant;
import java.util.Set;

@LinkedShape(targetClass = "https://example.org/types/Person")
public interface Person extends Shape {

    @LiteralProperty(path = "https://example.org/props/name")
    String name();

    @LiteralProperty(path = "https://example.org/props/hobby")
    String hobby();

    @LiteralProperty(path = "https://example.org/props/nickName")
    Set<String> nickNames();

    @LiteralProperty(path = "https://example.org/props/birthDate")
    Instant birthDate();

    @LiteralProperty(path = "https://example.org/props/isRealPerson")
    Boolean isRealPerson();

    @ObjectProperty(path = "https://example.org/props/bestFriend")
    Person bestFriend();

    @ObjectProperty(path = "https://example.org/props/hasFriend")
    Set<Person> friends();

    @ObjectProperty(path = "https://example.org/props/hasPet")
    Set<Pet> pets();

    @ObjectProperty(path = "https://example.org/props/hasPet")
    Pet firstPet();

    @ObjectProperty(path = "https://example.org/props/pluralTestProp")
    Set<Person> pluralTestProp();
}
