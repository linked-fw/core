package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;

@LinkedShape
public interface SubTopic extends Topic {

    @Property(path = NS + "scope")
    String scope();
}
