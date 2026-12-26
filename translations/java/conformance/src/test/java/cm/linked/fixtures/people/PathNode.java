package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.util.Set;

@LinkedShape(targetClass = "linked://pp/Node", discovered = false)
public interface PathNode extends Shape {

    @LiteralProperty(path = "<linked://pp/knows>/<linked://pp/name>")
    String friendName();

    @LiteralProperty(path = "<linked://pp/email>|<linked://pp/phone>")
    Set<String> contact();

    @LiteralProperty(path = "^<linked://pp/knows>/<linked://pp/name>")
    String knownByName();

    @LiteralProperty(path = "<linked://pp/manages>+/<linked://pp/name>")
    Set<String> reportNames();

    @LiteralProperty(path = "<linked://pp/knows>*/<linked://pp/name>")
    Set<String> knowsChainNames();

    @LiteralProperty(path = "<linked://pp/knows>?/<linked://pp/name>")
    Set<String> maybeKnownNames();
}
