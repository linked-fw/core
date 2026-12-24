package cm.linked.query;

import cm.linked.Ref;
import cm.linked.wire.ContextValues;
import cm.linked.wire.DebugText;
import cm.linked.wire.SelectModel.NodeId;
import cm.linked.wire.Term;
import java.util.Optional;
import java.util.function.Supplier;

/**
 * A node known by name where the query runs, such as the user who asks: {@code Context.named("user")}. The JSON holds
 * the name, so whoever runs the query decides who it is.
 *
 * <p>With a value, {@link #withValue}, a query <em>for</em> the context is for that node; in conditions and data the
 * name is still what is written.
 */
public final class Context implements NodeReference {

    private final String name;
    private final Supplier<Ref> value;

    private Context(String name, Supplier<Ref> value) {
        this.name = name;
        this.value = value;
    }

    /** The context with this name. */
    public static Context named(String name) {
        return new Context(
                DebugText.fixed(Checks.given(name, "The name of a context"), "The name of a context"), () -> null);
    }

    /** The same context, with the node it stands for here. */
    public Context withValue(Ref node) {
        return new Context(name, () -> node);
    }

    /**
     * The same context, with a node that is looked up when it is needed, such as the user of the current request: {@code
     * Context.named("user").withValue(() -> session.get().user())}. It may give {@code null}. {@code forId} and {@code
     * forIds} look when they are called; the nodes to remove from a property are looked up when the query is written.
     */
    public Context withValue(Supplier<Ref> node) {
        return new Context(name, Checks.given(node, "The lookup of a context"));
    }

    Term term(String property) {
        return new Term.Context(name, property, value);
    }

    NodeId nodeId() {
        return new NodeId(name, value);
    }

    /** The id of the node now, for JSON that holds the ids alone. */
    String idToWrite() {
        Ref node = ContextValues.lookUp(value);
        if (node == null) {
            throw new UnresolvedContextException(name);
        }
        return node.id();
    }

    /** The name. */
    public String name() {
        return name;
    }

    /** The node it stands for here, if that is known. */
    public Optional<Ref> value() {
        return Optional.ofNullable(value.get());
    }

    /**
     * The node read as a shape, to compare with its properties: {@code p.hobby.eq(user.as(Person_.SHAPE).hobby)}. The
     * JSON holds the last label only, so follow no relation unless the receiver knows about it. The receiver looks that
     * label up on the shape of the query, not on this one: compare ids where you can, {@code p.author().eq(user)}.
     *
     * <p>To read a property, the context must have a value at that moment, as in the core; the value is not written.
     */
    public <N extends NodePath<N>> N as(ShapeType<?, N, ?, ?> shape) {
        return shape.node(Route.context(this, shape.definition()));
    }

    @Override
    public String toString() {
        return DebugText.of(this, name);
    }
}
