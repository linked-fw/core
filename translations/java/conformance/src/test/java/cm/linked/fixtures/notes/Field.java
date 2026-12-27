package cm.linked.fixtures.notes;

import cm.linked.Ref;

/** The vocabulary of the field notes. */
public final class Field {

    public static final String NS = "https://example.org/field/";

    private Field() {}

    /** A node of the vocabulary. */
    public static Ref field(String name) {
        return Ref.of(NS + name);
    }
}
