package cm.linked.conformance;

import cm.linked.Ref;

/** Nodes that the cases mention. */
public final class Nodes {

    static final String ENTITIES = "linked://tmp/entities/";

    private Nodes() {}

    /** The node called {@code entity('p1')} in the contract. */
    public static Ref entity(String name) {
        return Ref.of(ENTITIES + name);
    }
}
