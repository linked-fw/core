package cm.linked.shacl;

import cm.linked.XSD;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.NodeKind;
import cm.linked.shape.Property;
import cm.linked.shape.RdfListCell;
import cm.linked.shape.Shape;
import java.util.List;
import java.util.Set;

/** A property of a shape, as data. */
@LinkedShape(
        targetClass = "http://www.w3.org/ns/shacl#PropertyShape",
        description =
                "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)")
public interface PropertyShape extends Shape {

    /** The path from the node to the values. */
    @Property(path = "http://www.w3.org/ns/shacl#path", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    Shape path();

    /** The shape of the values. */
    @Property(path = "http://www.w3.org/ns/shacl#node")
    NodeShape valueShape();

    /** What the values can be. */
    @Property(path = "http://www.w3.org/ns/shacl#nodeKind", anyShape = true)
    Shape nodeKind();

    /** The datatype of the values. */
    @Property(path = "http://www.w3.org/ns/shacl#datatype", anyShape = true)
    Shape datatype();

    /** The greatest number of values. */
    @Property(path = "http://www.w3.org/ns/shacl#maxCount")
    Integer maxCount();

    /** The least number of values. */
    @Property(path = "http://www.w3.org/ns/shacl#minCount")
    Integer minCount();

    /** The name for people. */
    @Property(path = "http://www.w3.org/ns/shacl#name")
    String name();

    /** What the property means. */
    @Property(path = "http://www.w3.org/ns/shacl#description")
    String description();

    /** The class of the values. The JSON calls it {@code class}, which is a reserved word in Java. */
    @Property(label = "class", path = "http://www.w3.org/ns/shacl#class", anyShape = true)
    Shape valueClass();

    /** The allowed values, in order. */
    @Property(path = "http://www.w3.org/ns/shacl#in")
    List<Object> in();

    /** A property with the same values. */
    @Property(path = "http://www.w3.org/ns/shacl#equals", anyShape = true)
    Shape equalsConstraint();

    /** A property that shares no value with this one. */
    @Property(path = "http://www.w3.org/ns/shacl#disjoint", anyShape = true)
    Shape disjoint();

    /** A property whose values are all greater. */
    @Property(path = "http://www.w3.org/ns/shacl#lessThan", anyShape = true)
    Shape lessThan();

    /** A property whose values are all greater or the same. */
    @Property(path = "http://www.w3.org/ns/shacl#lessThanOrEquals", anyShape = true)
    Shape lessThanOrEquals();

    /** A value that must be among the values. */
    @Property(path = "http://www.w3.org/ns/shacl#hasValue")
    Object hasValue();

    /** The value to assume when there is none. */
    @Property(path = "http://www.w3.org/ns/shacl#defaultValue")
    Object defaultValue();

    /** The least value. */
    @Property(path = "http://www.w3.org/ns/shacl#minInclusive", nodeKind = NodeKind.LITERAL)
    Object minInclusive();

    /** The greatest value. */
    @Property(path = "http://www.w3.org/ns/shacl#maxInclusive", nodeKind = NodeKind.LITERAL)
    Object maxInclusive();

    /** The number that values must exceed. */
    @Property(path = "http://www.w3.org/ns/shacl#minExclusive", nodeKind = NodeKind.LITERAL)
    Object minExclusive();

    /** The number that values must stay below. */
    @Property(path = "http://www.w3.org/ns/shacl#maxExclusive", nodeKind = NodeKind.LITERAL)
    Object maxExclusive();

    /** The least length of a value. */
    @Property(path = "http://www.w3.org/ns/shacl#minLength")
    Integer minLength();

    /** The greatest length of a value. */
    @Property(path = "http://www.w3.org/ns/shacl#maxLength")
    Integer maxLength();

    /** The regular expression that values match. */
    @Property(path = "http://www.w3.org/ns/shacl#pattern", datatype = XSD.STRING)
    String pattern();

    /** The position among the properties when shown. */
    @Property(path = "http://www.w3.org/ns/shacl#order")
    Integer order();

    /** The group the property is shown in. */
    @Property(path = "http://www.w3.org/ns/shacl#group")
    PropertyGroup group();

    /** How important the property is for a short display. */
    @Property(path = "https://linked.cm/ont/core/displayRank")
    Integer displayRank();

    /** Whether displays leave the property out. */
    @Property(path = "https://linked.cm/ont/core/displayHidden")
    Boolean displayHidden();

    /** Whether the values are part of the node. */
    @Property(path = "https://linked.cm/ont/core/contains")
    Boolean contains();

    /** The shape that {@link #qualifiedMaxCount()} counts values of. */
    @Property(path = "http://www.w3.org/ns/shacl#qualifiedValueShape", nodeKind = NodeKind.BLANK_NODE_OR_IRI)
    NodeShape qualifiedValueShape();

    /** The greatest number of values with {@link #qualifiedValueShape()}. */
    @Property(path = "http://www.w3.org/ns/shacl#qualifiedMaxCount")
    Integer qualifiedMaxCount();

    /** Whether the values are not checked. */
    @Property(path = "http://www.w3.org/ns/shacl#deactivated")
    Boolean deactivated();

    /** What to say about values that do not fit. */
    @Property(path = "http://www.w3.org/ns/shacl#message")
    Set<String> message();

    /** How bad it is when a value does not fit. */
    @Property(path = "http://www.w3.org/ns/shacl#severity", anyShape = true)
    Shape severity();

    /** The flags of {@link #pattern()}. */
    @Property(path = "http://www.w3.org/ns/shacl#flags", datatype = XSD.STRING)
    String flags();

    /** A list of the languages a value may be in. */
    @Property(path = "http://www.w3.org/ns/shacl#languageIn", owned = true)
    RdfListCell languageIn();

    /** Whether each language has at most one value. */
    @Property(path = "http://www.w3.org/ns/shacl#uniqueLang")
    Boolean uniqueLang();

    /** The least number of values with {@link #qualifiedValueShape()}. */
    @Property(path = "http://www.w3.org/ns/shacl#qualifiedMinCount")
    Integer qualifiedMinCount();

    /** The shapes of properties of the values. */
    @Property(path = "http://www.w3.org/ns/shacl#property", owned = true)
    Set<PropertyShape> properties();
}
