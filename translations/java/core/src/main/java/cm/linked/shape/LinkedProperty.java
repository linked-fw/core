package cm.linked.shape;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Declares a method of a shape interface as a property that can hold literals as well as nodes: the return type is {@code
 * Object}, {@code Set<Object>} or, for one ordered list, {@code List<Object>}.
 *
 * <p>Use {@link LiteralProperty} or {@link ObjectProperty} wherever the values are of one kind.
 *
 * <p>A method that a shape inherits may be declared again to narrow it; a {@code Set} can become one value with {@code
 * maxCount = 1}. The number of values, the node kind, what the values are, and {@link #deactivated()} are taken from
 * the inherited property when left out. Everything else is not: repeat {@link #in()} and the like, or the property is without.
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.CLASS)
public @interface LinkedProperty {

    /**
     * The path from the node to the values: an IRI, a prefixed name, or a SPARQL property path such as {@code
     * "^ex:knows/ex:name"} or {@code "<https://example.org/a>|<https://example.org/b>"}. A prefixed name is kept as it is
     * written, and only means something where the prefix is known: full IRIs work everywhere.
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
