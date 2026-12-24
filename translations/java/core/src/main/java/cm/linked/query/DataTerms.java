package cm.linked.query;

import cm.linked.Ref;
import cm.linked.ontology.Xsd;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Depth;
import cm.linked.wire.MutationModel.Data;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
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
        return Depth.guard(() -> {
            DataRules.check(data, complete);
            return description(data, null);
        });
    }

    /**
     * What a described node becomes. The last value is described in the same loop, so that a list spelled out cell by
     * cell can have any length.
     */
    private static Data.Description description(NodeData<?> data, ShapeDefinition written) {
        Map<String, Data> first = new LinkedHashMap<>();
        Map<String, Data> properties = first;
        NodeData.State state = data.state();
        while (state != null) {
            NodeData.State current = state;
            state = null;
            Map<String, Data> last = null;
            int left = current.values.size();
            for (Map.Entry<String, Object> entry : current.values.entrySet()) {
                PropertyDefinition property = current.shape.property(entry.getKey());
                left--;
                if (left == 0 && entry.getValue() instanceof NodeData<?> nested) {
                    state = nested.state();
                    last = new LinkedHashMap<>();
                    properties.put(
                            entry.getKey(), new Data.Description(state.id, writtenShape(property, state.shape), last));
                } else {
                    properties.put(entry.getKey(), value(property, entry.getValue()));
                }
            }
            properties = last;
        }
        return new Data.Description(data.state().id, written, first);
    }

    /** The shape to write with a node: its own, unless the property says the same. */
    private static ShapeDefinition writtenShape(PropertyDefinition property, ShapeDefinition own) {
        ShapeDefinition known = property.valueShape();
        return known != null && known.id().equals(own.id()) ? null : own;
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
            return description(nested, writtenShape(property, nested.state().shape));
        }
        try {
            return new Data.Single(Terms.of(day(property, value)));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("'" + property.label() + "' cannot be written: " + e.getMessage(), e);
        }
    }

    /** A day with a time and a zone is the day it is there, not the one it is in UTC. */
    private static Object day(PropertyDefinition property, Object value) {
        if (Xsd.date.equals(property.datatype())) {
            if (value instanceof OffsetDateTime dateTime) {
                return dateTime.toLocalDate();
            } else if (value instanceof ZonedDateTime dateTime) {
                return dateTime.toLocalDate();
            }
        }
        return value;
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
