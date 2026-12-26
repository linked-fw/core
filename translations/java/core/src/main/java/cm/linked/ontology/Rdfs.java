package cm.linked.ontology;

import cm.linked.Ref;

/** The terms of RDF Schema. */
public final class Rdfs {

    /** The namespace of the terms. */
    public static final String NAMESPACE = "http://www.w3.org/2000/01/rdf-schema#";

    /** The ontology itself. */
    public static final String _ontologyResource = "http://www.w3.org/2000/01/rdf-schema#";

    /** {@code rdfs:subPropertyOf}. */
    public static final String subPropertyOf = NAMESPACE + "subPropertyOf";

    /** {@code rdfs:subClassOf}. */
    public static final String subClassOf = NAMESPACE + "subClassOf";

    /** {@code rdfs:range}. */
    public static final String range = NAMESPACE + "range";

    /** {@code rdfs:isDefinedBy}. */
    public static final String isDefinedBy = NAMESPACE + "isDefinedBy";

    /** {@code rdfs:label}. */
    public static final String label = NAMESPACE + "label";

    /** {@code rdfs:comment}. */
    public static final String comment = NAMESPACE + "comment";

    /** {@code rdfs:Literal}. */
    public static final String Literal = NAMESPACE + "Literal";

    /** {@code rdfs:Datatype}. */
    public static final String Datatype = NAMESPACE + "Datatype";

    /** {@code rdfs:Class}. */
    public static final String Class = NAMESPACE + "Class";

    /** {@code rdfs:Resource}. */
    public static final String Resource = NAMESPACE + "Resource";

    private Rdfs() {}

    /** A term of the namespace by its local name. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}
