package cm.linked.shape;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Declares that nodes of this shape have no value for a property they would inherit: redeclare its method with this.
 *
 * <p>The shape then refuses a value for it, and so does a shape below it that declares the method again without a
 * {@code maxCount}. A property that a shape above requires cannot be disallowed, unless it is deactivated there.
 */
@Documented
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.CLASS)
public @interface Disallowed {}
