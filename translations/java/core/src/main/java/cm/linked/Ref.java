package cm.linked;

import cm.linked.query.NodeReference;
import java.util.Objects;

/**
 * A reference to a node by its IRI: {@code Ref.of("https://example.org/moa")}.
 *
 * <p>The id is used exactly as given; {@link Prefixes#expand} (or {@code Linked.iri("ex:moa")}) resolves a prefixed
 * name first.
 */
public final class Ref implements NodeReference {

    private final String id;

    private Ref(String id) {
        this.id = Objects.requireNonNull(id, "id");
    }

    /** A reference to the node with this id. */
    public static Ref of(String id) {
        return new Ref(id);
    }

    /** The id of the node, normally an IRI. */
    public String id() {
        return id;
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof Ref ref && ref.id.equals(id);
    }

    @Override
    public int hashCode() {
        return id.hashCode();
    }

    @Override
    public String toString() {
        return "<" + id + ">";
    }
}
