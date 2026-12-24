package cm.linked.shacl;

import cm.linked.ontology.Rdfs;
import cm.linked.ontology.Shacl;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.math.BigDecimal;

/** A group that properties are shown in. */
@LinkedShape(
        targetClass = Shacl.PropertyGroup,
        description =
                "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)")
public interface PropertyGroup extends Shape {

    /** What the group is about. */
    @LiteralProperty(path = Rdfs.comment)
    String description();

    /** The position among the groups. */
    @LiteralProperty(path = Shacl.order)
    BigDecimal order();
}
