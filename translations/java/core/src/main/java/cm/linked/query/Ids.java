package cm.linked.query;

import cm.linked.Prefix;
import cm.linked.Ref;
import cm.linked.shape.Shape;
import cm.linked.shape.ShapeDefinition;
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
        return Ref.of(plain ? id : Prefix.toFull(id));
    }

    static NodeReference[] references(String... ids) {
        return Checks.each("The ids", ids).stream().map(Ids::reference).toArray(NodeReference[]::new);
    }

    /** The node as a target that is read or changed, where a context with a value stands for that value. */
    static NodeId target(NodeReference node) {
        NodeId id = id(node);
        return node instanceof Context context
                ? context.value().map(value -> new NodeId(value.id())).orElse(id)
                : id;
    }

    /** The value, where a node of an answer stands for a reference to it. */
    static Object plain(Object value) {
        if (value instanceof Shape node) {
            return Ref.of(node.id());
        }
        return value instanceof Row row ? Ref.of(row.id()) : value;
    }

    /**
     * Refuses a node of an answer that has another shape than one that is wanted, as neither extends the other. Of a
     * reference nobody knows the shape.
     */
    static void checkShape(ShapeDefinition wanted, Object node, String what) {
        ShapeDefinition known =
                node instanceof RowView view ? view.$row().shape() : node instanceof Row row ? row.shape() : null;
        if (wanted != null && known != null && !known.isOrExtends(wanted) && !wanted.isOrExtends(known)) {
            throw new IllegalArgumentException(what + " takes nodes of " + wanted.name() + ", and this one was read as "
                    + known.name() + ". If it is both, use Ref.of(its id).");
        }
    }

    static NodeReference reference(NodeReference node) {
        return (NodeReference) plain(node);
    }

    static NodeId id(NodeReference given) {
        NodeReference node = reference(given);
        if (node instanceof Context context) {
            return context.nodeId();
        } else if (node instanceof Ref ref) {
            return new NodeId(ref.id());
        }
        throw new IllegalArgumentException(
                node == null ? "The id must not be null." : "Not a reference to a node: " + node);
    }
}
