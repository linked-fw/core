package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.time.Instant;
import java.util.Set;

@LinkedShape(targetClass = "https://example.org/types/Person")
public interface Person extends Shape {

    @Property(path = "https://example.org/props/name")
    String name();

    @Property(path = "https://example.org/props/hobby")
    String hobby();

    @Property(path = "https://example.org/props/nickName")
    Set<String> nickNames();

    @Property(path = "https://example.org/props/birthDate")
    Instant birthDate();

    @Property(path = "https://example.org/props/isRealPerson")
    boolean isRealPerson();

    @Property(path = "https://example.org/props/bestFriend")
    Person bestFriend();

    @Property(path = "https://example.org/props/hasFriend")
    Set<Person> friends();

    @Property(path = "https://example.org/props/hasPet")
    Set<Pet> pets();

    @Property(path = "https://example.org/props/hasPet")
    Pet firstPet();

    @Property(path = "https://example.org/props/pluralTestProp")
    Set<Person> pluralTestProp();
}
