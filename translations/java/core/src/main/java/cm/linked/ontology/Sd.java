package cm.linked.ontology;

import cm.linked.Ref;

/** The terms of SPARQL Service Description. */
public final class Sd {

    /** The namespace of the terms. */
    public static final String NAMESPACE = "http://www.w3.org/ns/sparql-service-description#";

    /** The ontology itself. */
    public static final String _ontologyResource = "http://www.w3.org/ns/sparql-service-description#";

    /** {@code sd:NamedGraph}. */
    public static final String NamedGraph = NAMESPACE + "NamedGraph";

    /** {@code sd:name}. */
    public static final String name = NAMESPACE + "name";

    private Sd() {}

    /** A term of the namespace by its local name. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}
