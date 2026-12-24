package cm.linked.shape;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Declares a method of a shape interface as a relation to other nodes.
 *
 * <pre>{@code
 * @ObjectProperty(path = Schema.knows)
 * Set<Person> knows();
 * }</pre>
 *
 * <p>The return type names the shape of the nodes, or {@link Shape} for nodes of any shape. {@code Set<T>} and {@code
 * Collection<T>} are any number of nodes, {@code List<Shape>} is one ordered list ({@code rdf:List}), and anything else is
 * one node.
 *
 * <p>A method that a shape inherits may be declared again to narrow it; a {@code Set} can become one value with {@code
 * maxCount = 1}. The number of values, the node kind, what the values are, {@link #contains()} and {@link #deactivated()} are taken from
 * the inherited property when left out. Everything else is not: repeat {@link #in()} and the like, or the property is without.
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.CLASS)
public @interface ObjectProperty {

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

    /** The IRI of the class the values belong to, for a relation that names no shape. */
    String valueClass() default "";

    /**
     * Names {@link Shape} itself as the shape of the values. A relation of type {@code Shape} otherwise states no shape,
     * which reads the same but is stored differently.
     */
    boolean anyShape() default false;

    /** Set when the node owns the values: they are part of it, and are deleted with it. */
    boolean contains() default false;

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
