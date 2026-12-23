package cm.linked.wire;

import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

/**
 * The properties walked from a node; none for the node itself.
 *
 * @param segments the properties, in order
 */
public record PropertyPath(List<PropertyDefinition> segments) {

    /** The node itself. */
    public static final PropertyPath SELF = new PropertyPath(List.of());

    /** Copies the list. */
    public PropertyPath {
        segments = List.copyOf(segments);
    }

    /** The path one property further. */
    public PropertyPath then(PropertyDefinition property) {
        List<PropertyDefinition> longer = new ArrayList<>(segments);
        longer.add(property);
        return new PropertyPath(longer);
    }

    /** The last property, or {@code null} for the node itself. */
    public PropertyDefinition last() {
        return segments.isEmpty() ? null : segments.get(segments.size() - 1);
    }

    /** The labels joined by dots. */
    public String labels() {
        return segments.stream().map(PropertyDefinition::label).collect(Collectors.joining("."));
    }

    /**
     * The labels joined by dots, as read from a node of a shape. Where a property is not the one that shape would find,
     * {@code as(Name)} says which shape declares it.
     */
    public String labelsFrom(ShapeDefinition start) {
        List<String> parts = new ArrayList<>();
        ShapeDefinition current = start;
        for (PropertyDefinition segment : segments) {
            PropertyDefinition found = current == null ? null : current.findProperty(segment.label());
            if (found == null || !found.id().equals(segment.id())) {
                current = declaringShape(segment);
                parts.add("as(" + shapeName(segment) + ")");
            }
            parts.add(segment.label());
            if (segment.valueShape() != null) {
                current = segment.valueShape();
            }
        }
        return String.join(".", parts);
    }

    private static ShapeDefinition declaringShape(PropertyDefinition property) {
        return ShapeRegistry.find(property.declaringShapeId()).orElse(null);
    }

    private static String shapeName(PropertyDefinition property) {
        String id = property.declaringShapeId();
        return id.substring(id.lastIndexOf('/') + 1);
    }
}
