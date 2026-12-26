package cm.linked.shape;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Declares an interface as a shape: what nodes of a class look like.
 *
 * <pre>{@code
 * @LinkedShape(targetClass = Schema.Person)
 * public interface Person extends Shape {
 *     @LiteralProperty(path = Schema.name, required = true, maxLength = 80)
 *     String name();
 *
 *     @ObjectProperty(path = Schema.knows)
 *     Set<Person> knows();
 * }
 * }</pre>
 *
 * <p>Declare it in a file of its own, or as a member of a type. An interface declared inside a method is no shape: the
 * compiler does not show those to annotation processors, so no model comes out.
 */
@Documented
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.CLASS)
public @interface LinkedShape {

    /** The IRI of the class whose nodes have this shape. */
    String targetClass() default "";

    /** The name in the IRI of the shape; the name of the interface when left out. */
    String name() default "";

    /** What the shape describes. */
    String description() default "";

    /** Set when other shapes describe nodes of the same class on purpose. */
    boolean sharedTargetClass() default false;

    /** Set when a node of this shape exists only as part of the node that owns it. */
    boolean dependent() default false;

    /** Set when a node may have no properties but the declared ones. */
    boolean closed() default false;

    /** The IRIs of properties that a {@link #closed()} shape allows nevertheless. */
    String[] ignoredProperties() default {};

    /**
     * Whether {@link ShapeRegistry#global()} finds the shape by itself. Set it to {@code false} for a shape that only
     * some registries should have, and register it there.
     */
    boolean discovered() default true;
}
