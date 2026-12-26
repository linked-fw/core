/**
 * The vocabularies of the library: for each a class with a constant for every term, to use in shapes and queries.
 *
 * <p>A term is a string, so that it can stand in an annotation: {@code @LiteralProperty(path = Rdfs.label)}. Where a query
 * takes a node, {@code ref(Rdfs.Class)} or {@code Rdfs.ns("Class")} refers to it. A term whose name is a reserved word of
 * Java ends in an underscore: {@code Shacl.class_}.
 */
package cm.linked.ontology;
