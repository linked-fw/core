package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;

@LinkedShape
public interface SubTopic extends Topic {

    @LiteralProperty(path = NS + "scope")
    String scope();
}
