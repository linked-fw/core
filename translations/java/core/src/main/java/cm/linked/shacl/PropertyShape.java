package cm.linked.shacl;

import cm.linked.ontology.LinkedCore;
import cm.linked.ontology.Shacl;
import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedProperty;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.NodeKind;
import cm.linked.shape.ObjectProperty;
import cm.linked.shape.RdfListCell;
import cm.linked.shape.Shape;
import java.util.List;
import java.util.Set;

/** A property of a shape, as data. */
@LinkedShape(
        targetClass = Shacl.PropertyShape,
        description =
                "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)")
public interface PropertyShape extends Shape {

    /** The path from the node to the values. */
    @ObjectProperty(path = Shacl.path, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape path();

    /** The shape of the values. */
    @ObjectProperty(path = Shacl.node)
    NodeShape valueShape();

    /** What the values can be. */
    @ObjectProperty(path = Shacl.nodeKind, anyShape = true)
    Shape nodeKind();

    /** The datatype of the values. */
    @ObjectProperty(path = Shacl.datatype, anyShape = true)
    Shape datatype();

    /** The greatest number of values. */
    @LiteralProperty(path = Shacl.maxCount)
    Integer maxCount();

    /** The least number of values. */
    @LiteralProperty(path = Shacl.minCount)
    Integer minCount();

    /** The name for people. */
    @LiteralProperty(path = Shacl.name)
    String name();

    /** What the property means. */
    @LiteralProperty(path = Shacl.description)
    String description();

    /** The class of the values. The JSON calls it {@code class}, which is a reserved word in Java. */
    @ObjectProperty(label = "class", path = Shacl.class_, anyShape = true)
    Shape valueClass();

    /** The allowed values, in order. */
    @LinkedProperty(path = Shacl.in)
    List<Object> in();

    /** A property with the same values. */
    @ObjectProperty(path = Shacl.equals, anyShape = true)
    Shape equalsConstraint();

    /** A property that shares no value with this one. */
    @ObjectProperty(path = Shacl.disjoint, anyShape = true)
    Shape disjoint();

    /** A property whose values are all greater. */
    @ObjectProperty(path = Shacl.lessThan, anyShape = true)
    Shape lessThan();

    /** A property whose values are all greater or the same. */
    @ObjectProperty(path = Shacl.lessThanOrEquals, anyShape = true)
    Shape lessThanOrEquals();

    /** A value that must be among the values. */
    @LinkedProperty(path = Shacl.hasValue)
    Object hasValue();

    /** The value to assume when there is none. */
    @LinkedProperty(path = Shacl.defaultValue)
    Object defaultValue();

    /** The least value. */
    @LiteralProperty(path = Shacl.minInclusive, nodeKind = NodeKind.LITERAL)
    Object minInclusive();

    /** The greatest value. */
    @LiteralProperty(path = Shacl.maxInclusive, nodeKind = NodeKind.LITERAL)
    Object maxInclusive();

    /** The number that values must exceed. */
    @LiteralProperty(path = Shacl.minExclusive, nodeKind = NodeKind.LITERAL)
    Object minExclusive();

    /** The number that values must stay below. */
    @LiteralProperty(path = Shacl.maxExclusive, nodeKind = NodeKind.LITERAL)
    Object maxExclusive();

    /** The least length of a value. */
    @LiteralProperty(path = Shacl.minLength)
    Integer minLength();

    /** The greatest length of a value. */
    @LiteralProperty(path = Shacl.maxLength)
    Integer maxLength();

    /** The regular expression that values match. */
    @LiteralProperty(path = Shacl.pattern, datatype = Xsd.string)
    String pattern();

    /** The position among the properties when shown. */
    @LiteralProperty(path = Shacl.order)
    Integer order();

    /** The group the property is shown in. */
    @ObjectProperty(path = Shacl.group)
    PropertyGroup group();

    /** How important the property is for a short display. */
    @LiteralProperty(path = LinkedCore.displayRank)
    Integer displayRank();

    /** Whether displays leave the property out. */
    @LiteralProperty(path = LinkedCore.displayHidden)
    Boolean displayHidden();

    /** Whether the values are part of the node. */
    @LiteralProperty(path = LinkedCore.contains)
    Boolean contains();

    /** The shape that {@link #qualifiedMaxCount()} counts values of. */
    @ObjectProperty(path = Shacl.qualifiedValueShape, nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    NodeShape qualifiedValueShape();

    /** The greatest number of values with {@link #qualifiedValueShape()}. */
    @LiteralProperty(path = Shacl.qualifiedMaxCount)
    Integer qualifiedMaxCount();

    /** Whether the values are not checked. */
    @LiteralProperty(path = Shacl.deactivated)
    Boolean deactivated();

    /** What to say about values that do not fit. */
    @LiteralProperty(path = Shacl.message)
    Set<String> message();

    /** How bad it is when a value does not fit. */
    @ObjectProperty(path = Shacl.severity, anyShape = true)
    Shape severity();

    /** The flags of {@link #pattern()}. */
    @LiteralProperty(path = Shacl.flags, datatype = Xsd.string)
    String flags();

    /** A list of the languages a value may be in. */
    @ObjectProperty(path = Shacl.languageIn, contains = true)
    RdfListCell languageIn();

    /** Whether each language has at most one value. */
    @LiteralProperty(path = Shacl.uniqueLang)
    Boolean uniqueLang();

    /** The least number of values with {@link #qualifiedValueShape()}. */
    @LiteralProperty(path = Shacl.qualifiedMinCount)
    Integer qualifiedMinCount();

    /** The shapes of properties of the values. */
    @ObjectProperty(path = Shacl.property, contains = true)
    Set<PropertyShape> properties();
}
