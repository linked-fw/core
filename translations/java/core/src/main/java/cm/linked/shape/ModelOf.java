package cm.linked.shape;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * On a generated model: the interface it was made from. The annotation processor reads it in a later compilation, to
 * see whether that is a shape still.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.CLASS)
public @interface ModelOf {

    /** The full name of the interface. */
    String value();
}
