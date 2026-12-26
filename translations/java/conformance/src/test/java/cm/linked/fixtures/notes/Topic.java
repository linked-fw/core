package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.Shape;
import java.util.Set;

@LinkedShape(targetClass = NS + "Topic", description = "A subject a note is about.")
public interface Topic extends Shape {

    @LiteralProperty(path = NS + "topicName")
    String name();

    @ObjectProperty(path = NS + "broader")
    Set<Topic> broader();
}
