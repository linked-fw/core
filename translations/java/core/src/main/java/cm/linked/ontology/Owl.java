package cm.linked.ontology;

import cm.linked.Ref;

/** The terms of OWL, the Web Ontology Language. */
public final class Owl {

    /** The namespace of the terms. */
    public static final String NAMESPACE = "http://www.w3.org/2002/07/owl#";

    /** The ontology itself. */
    public static final String _ontologyResource = "http://www.w3.org/2002/07/owl";

    /** {@code owl:ObjectProperty}. */
    public static final String ObjectProperty = NAMESPACE + "ObjectProperty";

    /** {@code owl:DataProperty}, which OWL does not have: the term is {@link #DatatypeProperty}. */
    public static final String DataProperty = NAMESPACE + "DataProperty";

    /** {@code owl:DatatypeProperty}. */
    public static final String DatatypeProperty = NAMESPACE + "DatatypeProperty";

    /** {@code owl:equivalentClass}. */
    public static final String equivalentClass = NAMESPACE + "equivalentClass";

    private Owl() {}

    /** A term of the namespace by its local name. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}
