package cm.linked.ontology;

import cm.linked.Ref;

/** The terms of RDF itself. */
public final class Rdf {

    /** The namespace of the terms. */
    public static final String NAMESPACE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";

    /** The ontology itself. */
    public static final String _ontologyResource = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";

    /** {@code rdf:langString}. */
    public static final String langString = NAMESPACE + "langString";

    /** {@code rdf:type}. */
    public static final String type = NAMESPACE + "type";

    /** {@code rdf:Property}. */
    public static final String Property = NAMESPACE + "Property";

    /** {@code rdf:List}. */
    public static final String List = NAMESPACE + "List";

    /** {@code rdf:rest}. */
    public static final String rest = NAMESPACE + "rest";

    /** {@code rdf:first}. */
    public static final String first = NAMESPACE + "first";

    /** {@code rdf:nil}. */
    public static final String nil = NAMESPACE + "nil";

    /** {@code rdf:JSON}. */
    public static final String JSON = NAMESPACE + "JSON";

    private Rdf() {}

    /** A term of the namespace by its local name. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}
