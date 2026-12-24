package cm.linked.query;

import cm.linked.Prefixes;
import cm.linked.Ref;

/** The words of the DSL that belong to no path. Import them statically. */
public final class Linked {

    private Linked() {}

    /** Several selections as one: {@code fields(p.name, p.friends().name.as("friends"))}. */
    public static Fields fields(Selection... items) {
        return new Fields(items);
    }

    /** A reference to a node by its id, used exactly as given. */
    public static Ref ref(String id) {
        return Ref.of(Checks.given(id, "The id"));
    }

    /** A reference to a node by a full IRI or a prefixed name; the prefix is written out. */
    public static Ref iri(String iriOrPrefixedName) {
        return Ref.of(Prefixes.expand(Checks.given(iriOrPrefixedName, "The IRI")));
    }
}
