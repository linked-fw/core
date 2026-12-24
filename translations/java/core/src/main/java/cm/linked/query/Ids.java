package cm.linked.query;

import cm.linked.Prefixes;
import cm.linked.Ref;
import cm.linked.wire.SelectModel.NodeId;

/** Reads the ids that queries are given. */
final class Ids {

    private Ids() {}

    /**
     * The node a string names in a mutation: a full IRI, a prefixed name, a blank node label such as {@code _:b1}, or an
     * id without a colon, which stays as it is.
     */
    static Ref reference(String id) {
        boolean plain = Checks.given(id, "The id").indexOf(':') < 0 || id.startsWith("_:");
        return Ref.of(plain ? id : Prefixes.expand(id));
    }

    static NodeReference[] references(String... ids) {
        return Checks.each("The ids", ids).stream().map(Ids::reference).toArray(NodeReference[]::new);
    }

    /** The node as a target that is read or changed, where a context with a value stands for that value. */
    static NodeId target(NodeReference node) {
        NodeId id = id(node);
        return node instanceof Context context
                ? context.value().map(value -> new NodeId(value.id(), false)).orElse(id)
                : id;
    }

    static NodeId id(NodeReference node) {
        if (node instanceof Context context) {
            return new NodeId(context.name(), true);
        } else if (node instanceof Ref ref) {
            return new NodeId(ref.id(), false);
        }
        throw new IllegalArgumentException(
                node == null ? "The id must not be null." : "Not a reference to a node: " + node);
    }
}
