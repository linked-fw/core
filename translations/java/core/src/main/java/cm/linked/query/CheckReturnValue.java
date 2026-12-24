package cm.linked.query;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Says that calling a method of this type and doing nothing with the result is a mistake: a query that is made and not
 * sent does nothing. Error Prone, SpotBugs and IntelliJ IDEA know an annotation of this name, in any package.
 */
@Documented
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.CLASS)
public @interface CheckReturnValue {}
