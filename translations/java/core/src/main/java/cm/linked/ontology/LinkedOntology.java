package cm.linked.ontology;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Registers a class with the terms of a vocabulary as an ontology of the linked package it is in.
 *
 * <pre>{@code
 * @LinkedOntology(name = "schema", suggestedPrefix = "schema", data = "schema.ttl")
 * public final class Schema {
 *
 *     public static final String NAMESPACE = "https://schema.org/";
 *
 *     public static final String Person = NAMESPACE + "Person";
 *     public static final String name = NAMESPACE + "name";
 *
 *     private Schema() {}
 *
 *     public static Ref ns(String term) {
 *         return Ref.of(NAMESPACE + term);
 *     }
 * }
 * }</pre>
 *
 * <p>The namespace is the constant {@code NAMESPACE}; the other string constants in it are the terms. {@link Ontologies}
 * finds the class without naming it.
 */
@Documented
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.CLASS)
public @interface LinkedOntology {

    /** The name in the package: lower case letters and digits, in words joined by {@code -} or {@code _}. */
    String name();

    /**
     * The prefix for the namespace, as a suggestion: it is not loaded. See {@link Ontologies#suggestedPrefixes()} and
     * {@link cm.linked.Prefix#load}.
     */
    String suggestedPrefix() default "";

    /** The Turtle files of the ontology: resources, relative to the class, that are read when asked for. */
    String[] data() default {};
}
