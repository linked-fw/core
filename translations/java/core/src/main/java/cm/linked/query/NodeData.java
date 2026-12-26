package cm.linked.query;

import cm.linked.Ref;
import cm.linked.TypedLiteral;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.DebugText;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Describes a node to create, or what to change of one. Generated models add a method for each property: {@code
 * Person_.data().name("Moa").bestFriend(moa)}. Every method gives a new description, and the JSON keeps the order of
 * the calls.
 *
 * @param <D> the generated description itself
 */
public abstract class NodeData<D extends NodeData<D>> implements NodeValue {

    private final State state;

    /** For generated models. */
    protected NodeData(State state) {
        this.state = state;
    }

    /** The same description at another state. */
    protected abstract D self(State changed);

    /** The id of the node, used exactly as given. Without one, whoever runs the query makes one up. */
    public final D withId(String id) {
        return self(
                new State(state.shape, DebugText.fixed(Checks.given(id, "The id"), "The id of a node"), state.values));
    }

    /** The id of the node. */
    public final D withId(Ref id) {
        return withId(Checks.given(id, "The id").id());
    }

    /**
     * Sets a property by label, for code that learns the label at run time. A collection or an array is all values of the
     * property, sorted when it is a set without an order of its own; {@code null} clears it.
     */
    public final D set(String label, Object value) {
        ShapeDefinition wanted = state.shape.property(label).valueShape();
        Collection<?> given = value instanceof Object[] array
                ? Arrays.asList(array)
                : value instanceof Collection<?> many ? many : Collections.singletonList(value);
        given.forEach(one -> Ids.checkShape(wanted, one, "'" + label + "'"));
        if (value instanceof Object[] values) {
            return with(label, new Many(copy(label, Arrays.asList(values))));
        } else if (value instanceof Collection<?> values) {
            return with(label, new Many(copy(label, values)));
        }
        return with(label, constant(value));
    }

    /** Clears a property by label. A required one is refused. */
    public final D unset(String label) {
        return with(label, null);
    }

    /** Clears a property by label, even a required one: the node no longer fits its shape until it is set again. */
    public final D forceUnset(String label) {
        return with(label, Unset.INSTANCE);
    }

    /** Adds values to a relation by label, keeping those it has. */
    public final D add(String label, NodeValue... nodes) {
        Change change = change(label, (Object[]) nodes);
        return with(
                label,
                new Change(joined(change.added, Checks.each("The nodes for '" + label + "'", nodes)), change.removed));
    }

    /** Takes nodes away from a relation by label. */
    public final D remove(String label, NodeReference... nodes) {
        Change change = change(label, (Object[]) nodes);
        return with(
                label,
                new Change(change.added, joined(change.removed, Checks.each("The nodes for '" + label + "'", nodes))));
    }

    private Change change(String label, Object... nodes) {
        PropertyDefinition property = state.shape.property(label);
        if (property.valueShape() == null || property.list()) {
            throw new IllegalArgumentException("'" + label + "' of " + state.shape.name()
                    + " takes no added or removed values: it is not a relation to a known shape. Set all its values.");
        }
        for (Object node : nodes == null ? new Object[0] : nodes) {
            Ids.checkShape(property.valueShape(), node, "'" + label + "'");
        }
        return state.values.get(label) instanceof Change change ? change : new Change(null, null);
    }

    private D with(String label, Object value) {
        PropertyDefinition property = state.shape.property(label);
        Map<String, Object> values = new LinkedHashMap<>(state.values);
        values.put(property.label(), value);
        return self(new State(state.shape, state.id, Collections.unmodifiableMap(values)));
    }

    final State state() {
        return state;
    }

    private static List<Object> copy(String label, Collection<?> values) {
        List<Object> copy = Checks.ordered(values);
        copy.replaceAll(NodeData::constant);
        if (copy.contains(null)) {
            throw new IllegalArgumentException("The values of '" + label + "' hold null.");
        }
        return Collections.unmodifiableList(copy);
    }

    private static Object constant(Object value) {
        if (value instanceof String text) {
            return DebugText.value(text);
        } else if (value instanceof TypedLiteral literal) {
            return Terms.plain(literal);
        }
        return value instanceof Number number ? Checks.fixed(number) : Ids.plain(value);
    }

    @SuppressWarnings("unchecked")
    private static <T> List<T> joined(List<T> first, List<T> more) {
        List<T> all = new ArrayList<>(first == null ? List.of() : first);
        more.forEach(one -> all.add((T) Ids.plain(one)));
        return Collections.unmodifiableList(all);
    }

    /** The shape and the labels that are set. The values are in the JSON of the query. */
    @Override
    public String toString() {
        return DebugText.of(this, state.shape.name() + state.values.keySet());
    }

    /** What a description holds. Generated models pass it on. */
    public static final class State {

        final ShapeDefinition shape;
        final String id;
        final Map<String, Object> values;

        private State(ShapeDefinition shape, String id, Map<String, Object> values) {
            this.shape = shape;
            this.id = id;
            this.values = values;
        }

        static State of(ShapeDefinition shape) {
            return new State(shape, null, Map.of());
        }
    }

    /** All values of a property. */
    record Many(List<Object> values) {}

    /** Values to add and to take away; {@code null} when there are none of a kind. */
    record Change(List<NodeValue> added, List<NodeReference> removed) {}

    /** A property that is cleared without asking whether it may be. */
    enum Unset {
        INSTANCE
    }
}
