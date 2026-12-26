package cm.linked.ontology;

import cm.linked.Ref;

/** The terms of PROV-O, where data comes from. */
public final class Prov {

    /** The namespace of the terms. */
    public static final String NAMESPACE = "http://www.w3.org/ns/prov#";

    /** The ontology itself. */
    public static final String _ontologyResource = "http://www.w3.org/ns/prov#";

    /** {@code prov:wasAttributedTo}. */
    public static final String wasAttributedTo = NAMESPACE + "wasAttributedTo";

    private Prov() {}

    /** A term of the namespace by its local name. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}
