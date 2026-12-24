package cm.linked.shape;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Declares a method of a shape interface as a property with literals.
 *
 * <pre>{@code
 * @LiteralProperty(path = Schema.name, required = true, maxLength = 80)
 * String name();
 * }</pre>
 *
 * <p>The return type gives the datatype and how many values there can be: {@code Set<T>} and {@code Collection<T>} are
 * any number, {@code List<T>} is one ordered list ({@code rdf:List}), and anything else is one value.
 *
 * <table>
 * <caption>What the return type means</caption>
 * <tr><th>Return type</th><th>Datatype</th></tr>
 * <tr><td>{@code String}</td><td>none unless {@link #datatype()} gives one</td></tr>
 * <tr><td>{@code int}/{@code Integer}, {@code long}/{@code Long}, {@code BigInteger}</td>
 *     <td>{@code xsd:integer}, {@code xsd:long}, {@code xsd:integer}</td></tr>
 * <tr><td>{@code BigDecimal}, {@code double}/{@code Double}, {@code float}/{@code Float}</td>
 *     <td>{@code xsd:decimal}, {@code xsd:double}, {@code xsd:float}</td></tr>
 * <tr><td>{@code boolean}/{@code Boolean}</td><td>{@code xsd:boolean}</td></tr>
 * <tr><td>{@code Instant}, {@code OffsetDateTime}, {@code ZonedDateTime}</td><td>{@code xsd:dateTime}</td></tr>
 * <tr><td>{@code LocalDate}</td><td>{@code xsd:date}</td></tr>
 * <tr><td>{@code Object}</td><td>any</td></tr>
 * </table>
 *
 * <p>A method that a shape inherits may be declared again to narrow it; a {@code Set} can become one value with {@code
 * maxCount = 1}. The number of values, the node kind, what the values are, and {@link #deactivated()} are taken from
 * the inherited property when left out. Everything else is not: repeat the pattern, the
 * lengths, the ranges and {@link #in()}, or the property is without.
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.CLASS)
public @interface LiteralProperty {

    /**
     * The path from the node to the values: an IRI, a prefixed name, or a SPARQL property path such as {@code
     * "^ex:knows/ex:name"} or {@code "<https://example.org/a>|<https://example.org/b>"}. A prefixed name is kept as it is
     * written, and expanded when the shape is stored, with the map of {@link cm.linked.Prefix}.
     */
    String path();

    /** The name of the property in queries; the name of the method when left out. */
    String label() default "";

    /** Short for {@code minCount = 1}. */
    boolean required() default false;

    /** The least number of values. */
    int minCount() default -1;

    /** The greatest number of values. */
    int maxCount() default -1;

    /** The IRI of the datatype, one of {@link cm.linked.ontology.Xsd} or another. */
    String datatype() default "";

    /**
     * A regular expression that string values match somewhere, as JavaScript reads it. The compiler refuses the few
     * that cannot be matched here, such as a lookbehind that repeats a group without end.
     */
    String pattern() default "";

    /** Flags of {@link #pattern()}: any of {@code i}, {@code m}, {@code s}, {@code u}. */
    String patternFlags() default "";

    /** The languages that a text may be in, such as {@code "nl"} or {@code "en-GB"}. */
    String[] languageIn() default {};

    /** Whether there is at most one text for each language. */
    boolean uniqueLang() default false;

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

    /** The IRI of a property whose values are all greater. */
    String lessThan() default "";

    /** The IRI of a property whose values are all greater or the same. */
    String lessThanOrEquals() default "";

    /** The kinds of node the values may be. */
    NodeKind[] nodeKind() default {};

    /** The values that are allowed: IRIs for a relation, otherwise literals. */
    String[] in() default {};

    /** A value that must be among the values: an IRI for a relation, otherwise a literal, which may be empty. */
    String hasValue() default "";

    /** The value to assume when there is none; an empty text is one, when it is given. */
    String defaultValue() default "";

    /** The IRI of a property with the same values. */
    String equals() default "";

    /** The IRI of a property that shares no value with this one. */
    String disjoint() default "";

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
