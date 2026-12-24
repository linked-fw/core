package cm.linked.shape;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Declares a method of a shape interface as a property.
 *
 * <p>The return type says most of it:
 *
 * <table>
 * <caption>What the return type means</caption>
 * <tr><th>Return type</th><th>Property</th></tr>
 * <tr><td>{@code String}</td><td>a literal; no datatype unless {@link #datatype()} gives one</td></tr>
 * <tr><td>{@code int}/{@code Integer}, {@code long}/{@code Long}, {@code BigInteger}</td>
 *     <td>{@code xsd:integer}, {@code xsd:long}, {@code xsd:integer}</td></tr>
 * <tr><td>{@code BigDecimal}, {@code double}/{@code Double}, {@code float}/{@code Float}</td>
 *     <td>{@code xsd:decimal}, {@code xsd:double}, {@code xsd:float}</td></tr>
 * <tr><td>{@code boolean}/{@code Boolean}</td><td>{@code xsd:boolean}</td></tr>
 * <tr><td>{@code Instant}, {@code OffsetDateTime}, {@code ZonedDateTime}</td><td>{@code xsd:dateTime}</td></tr>
 * <tr><td>{@code LocalDate}</td><td>{@code xsd:date}</td></tr>
 * <tr><td>a shape</td><td>a relation to nodes of that shape</td></tr>
 * <tr><td>{@link Shape}</td><td>a relation to nodes of any shape</td></tr>
 * <tr><td>{@code Object}</td><td>a literal or a node</td></tr>
 * <tr><td>{@code Set<T>}, {@code Collection<T>}</td><td>any number of values; anything else is one value</td></tr>
 * <tr><td>{@code List<String>}, {@code List<Shape>}, {@code List<Object>}, …</td>
 *     <td>one ordered list ({@code rdf:List}) of literals, of nodes, or of both</td></tr>
 * </table>
 *
 * <p>A method that a shape inherits may be declared again to narrow it; a {@code Set} can become one value with {@code maxCount = 1}. The number of values, the node kind, what
 * the values are, {@link #owned()} and {@link #deactivated()} are taken from the inherited property when left out.
 * Everything else is not: repeat the pattern, the lengths, the ranges and {@link #in()}, or the property is without.
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.CLASS)
public @interface Property {

    /**
     * The path from the node to the values: an IRI, a prefixed name, or a SPARQL property path such as {@code
     * "^ex:knows/ex:name"} or {@code "<https://example.org/a>|<https://example.org/b>"}. A prefixed name is kept as it is
     * written, and only means something where the prefix is known: full IRIs work everywhere.
     */
    String path();

    /** The name of the property in queries; the name of the method when left out. */
    String label() default "";

    /** The IRI of the datatype, one of {@link cm.linked.XSD} or another. */
    String datatype() default "";

    /** The kinds of node the values may be. */
    NodeKind[] nodeKind() default {};

    /** The least number of values. */
    int minCount() default -1;

    /** The greatest number of values. */
    int maxCount() default -1;

    /** Short for {@code minCount = 1}. */
    boolean required() default false;

    /** The IRI of the class the values belong to, for a relation that names no shape. */
    String valueClass() default "";

    /**
     * Names {@link Shape} itself as the shape of the values. A relation of type {@code Shape} otherwise states no shape,
     * which reads the same but is stored differently.
     */
    boolean anyShape() default false;

    /** Set when the values are part of the node: they are deleted with it. */
    boolean owned() default false;

    /**
     * A regular expression that string values match somewhere, as JavaScript reads it. The compiler refuses the few
     * that cannot be matched here, such as a lookbehind that repeats a group without end.
     */
    String pattern() default "";

    /** Flags of {@link #pattern()}: any of {@code i}, {@code m}, {@code s}, {@code u}. */
    String patternFlags() default "";

    /** The least length of a string value. */
    int minLength() default -1;

    /** The greatest length of a string value. */
    int maxLength() default -1;

    /** The least value of a number. */
    double minInclusive() default Double.NaN;

    /** The greatest value of a number. */
    double maxInclusive() default Double.NaN;

    /** The number that values must exceed. */
    double minExclusive() default Double.NaN;

    /** The number that values must stay below. */
    double maxExclusive() default Double.NaN;

    /** The values that are allowed: IRIs for a relation, otherwise literals. */
    String[] in() default {};

    /** A value that must be among the values: an IRI for a relation, otherwise a literal, which may be empty. */
    String hasValue() default "";

    /** The value to assume when there is none; an empty text is one, when it is given. */
    String defaultValue() default "";

    /** The IRI of a property with the same values. */
    String equalTo() default "";

    /** The IRI of a property that shares no value with this one. */
    String disjoint() default "";

    /** The IRI of a property whose values are all greater. */
    String lessThan() default "";

    /** The IRI of a property whose values are all greater or the same. */
    String lessThanOrEquals() default "";

    /** The IRI of the property of the values to sort them by. */
    String sortBy() default "";

    /** A name for people. */
    String name() default "";

    /** What the property means. */
    String description() default "";

    /** The position among the properties when shown; NaN when it has none. */
    double order() default Double.NaN;

    /** The IRI of the group the property is shown in. */
    String group() default "";

    /** How important the property is for a short display. */
    double displayRank() default Double.NaN;

    /** Set to leave the property out of displays. */
    boolean displayHidden() default false;

    /** Set to keep the property without checking its values. */
    boolean deactivated() default false;
}
