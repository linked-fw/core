package cm.linked.fixtures.vocabulary;

import cm.linked.Ref;
import cm.linked.ontology.LinkedOntology;

/** A part of schema.org. */
@LinkedOntology(name = "schema", suggestedPrefix = "schema", data = "schema.ttl")
public final class Schema {

    public static final String NAMESPACE = "https://schema.org/";

    public static final String Person = NAMESPACE + "Person";
    public static final String name = NAMESPACE + "name";
    public static final String knows = NAMESPACE + "knows";
    public static final String _3DModel = NAMESPACE + "3DModel";

    /** No term of this vocabulary. */
    public static final String SOURCE = "https://example.org/schema";

    private Schema() {}

    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}
