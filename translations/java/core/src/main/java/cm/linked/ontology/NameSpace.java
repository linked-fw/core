package cm.linked.ontology;

import cm.linked.Ref;
import java.util.Objects;
import java.util.function.Function;

/** Makes references to the terms of a vocabulary. */
public final class NameSpace {

    private NameSpace() {}

    /**
     * A function from the local name of a term to a reference to it: {@code createNameSpace("https://schema.org/")
     * .apply("knows")}.
     */
    public static Function<String, Ref> createNameSpace(String iri) {
        Objects.requireNonNull(iri, "The namespace must not be null.");
        return term -> Ref.of(iri + Objects.requireNonNull(term, "The term must not be null."));
    }
}
