package cm.linked.query;

import cm.linked.Ref;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel.Data;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/** Turns a description of a node into what is written. */
final class DataTerms {

    private DataTerms() {}

    /** A new node, whose required properties must all be there. */
    static Data.Description complete(NodeData<?> data) {
        return checked(data, true);
    }

    /** What changes of an existing node. */
    static Data.Description partial(NodeData<?> data) {
        if (data.state().id != null) {
            throw new IllegalArgumentException("An id in the data names a node to create. Name the node to change with "
                    + "forId(\"" + data.state().id + "\").");
        }
        return checked(data, false);
    }

    private static Data.Description checked(NodeData<?> data, boolean complete) {
        DataRules.check(data, complete);
        return description(data, null);
    }

    private static Data.Description description(NodeData<?> data, ShapeDefinition written) {
        NodeData.State state = data.state();
        Map<String, Data> properties = new LinkedHashMap<>();
        state.values.forEach((label, value) -> properties.put(label, value(state.shape.property(label), value)));
        return new Data.Description(state.id, written, properties);
    }

    private static Data value(PropertyDefinition property, Object value) {
        if (value == null || value == NodeData.Unset.INSTANCE) {
            return new Data.Unset();
        } else if (value instanceof NodeData.Many many) {
            return new Data.Items(values(property, many.values()));
        } else if (value instanceof NodeData.Change change) {
            return new Data.Change(
                    change.added() == null ? null : values(property, change.added()),
                    change.removed() == null
                            ? null
                            : change.removed().stream().map(DataTerms::removed).toList());
        } else if (value instanceof NodeData<?> nested) {
            ShapeDefinition own = nested.state().shape;
            ShapeDefinition known = property.valueShape();
            return description(nested, known != null && known.id().equals(own.id()) ? null : own);
        }
        try {
            return new Data.Single(Terms.of(value));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("'" + property.label() + "' cannot be written: " + e.getMessage(), e);
        }
    }

    private static List<Data> values(PropertyDefinition property, List<?> values) {
        return values.stream().map(value -> value(property, value)).toList();
    }

    /** The node of a context is looked up as late as the core does it. */
    private static Supplier<String> removed(NodeReference node) {
        if (node instanceof Ref ref) {
            return ref::id;
        }
        Context context = (Context) node;
        return () -> context.value()
                .orElseThrow(() -> new IllegalStateException("Removing the context \"" + context.name()
                        + "\" needs its value: the JSON holds the ids of the nodes to remove. Use withValue(ref)."))
                .id();
    }
}
