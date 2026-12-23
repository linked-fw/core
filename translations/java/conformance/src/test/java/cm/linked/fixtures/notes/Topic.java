package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.util.Set;

@LinkedShape(targetClass = NS + "Topic", description = "A subject a note is about.")
public interface Topic extends Shape {

    @Property(path = NS + "topicName")
    String name();

    @Property(path = NS + "broader")
    Set<Topic> broader();
}
