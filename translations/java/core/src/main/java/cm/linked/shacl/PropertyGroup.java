package cm.linked.shacl;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.math.BigDecimal;

/** A group that properties are shown in. */
@LinkedShape(
        targetClass = "http://www.w3.org/ns/shacl#PropertyGroup",
        description =
                "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)")
public interface PropertyGroup extends Shape {

    /** What the group is about. */
    @Property(path = "http://www.w3.org/2000/01/rdf-schema#comment")
    String description();

    /** The position among the groups. */
    @Property(path = "http://www.w3.org/ns/shacl#order")
    BigDecimal order();
}
