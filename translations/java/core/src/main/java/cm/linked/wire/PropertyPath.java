package cm.linked.wire;

import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

/**
 * The properties walked from a node; none for the node itself.
 *
 * <p>A path holds the one it continues, so that a step costs the same however long the path is: a model makes the path
 * of each of its properties at every step.
 */
public final class PropertyPath {

    /** The node itself, of whatever scope the path is used in. */
    public static final PropertyPath SELF = new PropertyPath(null, null, 0);

    private final PropertyPath root;
    private final PropertyPath start;
    private final PropertyDefinition last;
    private final int length;

    private PropertyPath(PropertyPath start, PropertyDefinition last, int length) {
        this.root = start == null ? this : start.root;
        this.start = start;
        this.last = last;
        this.length = length;
    }

    /**
     * The node itself, told apart from every other: each callback gets one of its own, so that a path in it says which
     * node it is of. It equals {@link #SELF}: a query compares by what its paths walk.
     */
    public static PropertyPath start() {
        return new PropertyPath(null, null, 0);
    }

    /** The node the path starts at; {@link #SELF} when it is not told apart. */
    public PropertyPath root() {
        return root;
    }

    /** Whether the path starts at this node, or at one that is not told apart. */
    public boolean isOf(PropertyPath node) {
        return root == node || root == SELF;
    }

    /** The same properties from another node. */
    public PropertyPath from(PropertyPath node) {
        return after(node, 0);
    }

    /** The properties after so many of the first, from another node. */
    public PropertyPath after(PropertyPath node, int skipped) {
        PropertyPath path = node;
        for (PropertyDefinition segment : segments().subList(skipped, length)) {
            path = path.then(segment);
        }
        return path;
    }

    /** The path one property further. */
    public PropertyPath then(PropertyDefinition property) {
        return new PropertyPath(this, property, length + 1);
    }

    /** The path of so many of the first properties. */
    public PropertyPath first(int count) {
        PropertyPath path = this;
        while (path.length > count) {
            path = path.start;
        }
        return path;
    }

    /** The last property, or {@code null} for the node itself. */
    public PropertyDefinition last() {
        return last;
    }

    /** The number of properties. */
    public int length() {
        return length;
    }

    /** The properties, in order. */
    public List<PropertyDefinition> segments() {
        PropertyDefinition[] segments = new PropertyDefinition[length];
        for (PropertyPath path = this; path.length > 0; path = path.start) {
            segments[path.length - 1] = path.last;
        }
        return Arrays.asList(segments);
    }

    /** The labels joined by dots. */
    public String labels() {
        return segments().stream().map(PropertyDefinition::label).collect(Collectors.joining("."));
    }

    /**
     * The labels joined by dots, as read from a node of a shape. Where a property is not the one that shape would find,
     * {@code as(Name)} says which shape declares it.
     */
    public String labelsFrom(ShapeDefinition start) {
        List<String> parts = new ArrayList<>();
        ShapeDefinition current = start;
        for (PropertyDefinition segment : segments()) {
            PropertyDefinition found = current == null ? null : current.findProperty(segment.label());
            if (!segment.isMatch() && (found == null || !found.id().equals(segment.id()))) {
                current = segment.declaringShape();
                parts.add("as(" + segment.declaringShape().name() + ")");
            }
            parts.add(segment.label());
            if (segment.valueShape() != null) {
                current = segment.valueShape();
            }
        }
        return String.join(".", parts);
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof PropertyPath path && segments().equals(path.segments());
    }

    @Override
    public int hashCode() {
        return segments().hashCode();
    }

    @Override
    public String toString() {
        return labels();
    }
}
