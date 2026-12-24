package cm.linked.shape;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Declares that nodes of this shape have no value for a property they would inherit: redeclare its method with this.
 *
 * <p>It only works for a property whose nearest declaration says how many values there can be: one value, or a {@code
 * Set} with a {@link ObjectProperty#maxCount()}. Otherwise the shape keeps accepting values, as in every other implementation,
 * and the compiler warns; {@code @SuppressWarnings("linked")} on the method silences that.
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.CLASS)
public @interface Disallowed {}
