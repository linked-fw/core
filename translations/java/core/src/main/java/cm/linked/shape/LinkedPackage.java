package cm.linked.shape;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Names the linked package that the shapes of a Java package belong to, in its {@code package-info.java}. It holds for
 * the packages below it too, unless they name their own.
 *
 * <pre>{@code
 * @LinkedPackage(name = "@acme/crm")
 * package com.acme.crm;
 * }</pre>
 */
@Documented
@Target(ElementType.PACKAGE)
@Retention(RetentionPolicy.CLASS)
public @interface LinkedPackage {

    /** The name, which decides the IRI of every shape in it: {@code https://linked.cm/shape/{slug of name}/{shape}}. */
    String name();

    /** The root of the IRIs, when the package publishes under one of its own. */
    String baseUri() default PackageInfo.DEFAULT_BASE_URI;
}
