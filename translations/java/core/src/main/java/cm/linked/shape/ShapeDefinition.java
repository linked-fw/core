package cm.linked.shape;

import cm.linked.UnknownPrefixException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.function.Supplier;

/**
 * The metadata of a shape. The generated model holds that of its shape ({@code Person_.SHAPE.definition()}), and {@link
 * ShapeRegistry} finds all of them.
 */
public final class ShapeDefinition {

    private final PackageInfo packageInfo;
    private final String name;
    private final String id;
    private final ShapeDefinition parent;
    private final String targetClass;
    private final String description;
    private final boolean sharedTargetClass;
    private final boolean dependent;
    private final boolean closed;
    private final List<String> ignoredProperties;
    private final List<PropertyDefinition> properties;

    private ShapeDefinition(Builder builder) {
        this.packageInfo = builder.packageInfo;
        this.name = builder.name;
        this.id = packageInfo.shapeIri(name);
        this.parent = builder.parent;
        this.targetClass = builder.targetClass;
        this.description = builder.description;
        this.sharedTargetClass = builder.sharedTargetClass;
        this.dependent = builder.dependent;
        this.closed = builder.closed;
        this.ignoredProperties = List.copyOf(builder.ignoredProperties);
        List<PropertyDefinition> own = new ArrayList<>();
        for (PropertyDefinition.Builder property : builder.properties) {
            own.add(new PropertyDefinition(PropertyRules.complete(property, name, parent), id, this));
        }
        for (String label : builder.disallowed) {
            own.add(new PropertyDefinition(PropertyRules.disallowed(label, name, parent), id, this));
        }
        for (int i = 0; i < own.size(); i++) {
            String label = own.get(i).label();
            if (own.stream().limit(i).anyMatch(property -> property.label().equals(label))) {
                throw new ShapeException(label, "Shape " + name + " declares two properties '" + label + "'.");
            }
        }
        this.properties = List.copyOf(own);
    }

    /** Starts the definition of a shape. */
    public static Builder builder(PackageInfo packageInfo, String name) {
        return new Builder(packageInfo, name);
    }

    /** The IRI of the shape. */
    public String id() {
        return id;
    }

    /** The name, the last part of the IRI. */
    public String name() {
        return name;
    }

    /** The package the shape belongs to. */
    public PackageInfo packageInfo() {
        return packageInfo;
    }

    /** The shape this one extends; {@code null} for {@link Shape} itself only. */
    public ShapeDefinition parent() {
        return parent;
    }

    /** The IRI of the class whose nodes have this shape, or {@code null}. */
    public String targetClass() {
        return targetClass;
    }

    /** What the shape describes, or {@code null}. */
    public String description() {
        return description;
    }

    /** Whether other shapes describe nodes of the same class on purpose. */
    public boolean sharedTargetClass() {
        return sharedTargetClass;
    }

    /** Whether nodes exist only as part of the node that owns them. */
    public boolean dependent() {
        return dependent;
    }

    /** Whether nodes may have no properties but the declared ones. */
    public boolean closed() {
        return closed;
    }

    /** The IRIs of the properties a {@link #closed()} shape allows nevertheless. */
    public List<String> ignoredProperties() {
        return ignoredProperties;
    }

    /** The properties the shape declares itself, in order. */
    public List<PropertyDefinition> properties() {
        return properties;
    }

    /** Every label once: the shape's own first, then those it inherits. */
    public List<String> labels() {
        LinkedHashSet<String> labels = new LinkedHashSet<>();
        for (ShapeDefinition shape = this; shape != null; shape = shape.parent) {
            shape.properties.forEach(property -> labels.add(property.label()));
        }
        return List.copyOf(labels);
    }

    /**
     * The property with this label: the shape's own, or the nearest inherited one; {@code $type} is on every shape.
     *
     * @return the property, or {@code null} when there is none
     */
    public PropertyDefinition findProperty(String label) {
        for (ShapeDefinition shape = this; shape != null; shape = shape.parent) {
            for (PropertyDefinition property : shape.properties) {
                if (property.label().equals(label)) {
                    return property;
                }
            }
        }
        return label.equals("$type") ? PropertyDefinition.NODE_TYPE : null;
    }

    /**
     * The property with this label.
     *
     * @throws IllegalArgumentException when the shape has none
     */
    public PropertyDefinition property(String label) {
        PropertyDefinition found = findProperty(label);
        if (found == null) {
            throw new IllegalArgumentException(
                    "Shape " + name + " has no property '" + label + "'. It has: " + String.join(", ", labels()) + ".");
        }
        return found;
    }

    /** Whether this is the given shape or extends it. */
    public boolean isOrExtends(ShapeDefinition other) {
        for (ShapeDefinition shape = this; shape != null; shape = shape.parent) {
            if (shape.id.equals(other.id)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Checks what needs the value shapes: that a narrowed relation leads to the inherited value shape or one that
     * extends it. The annotation processor calls this; call it yourself after building shapes by hand.
     *
     * @throws ShapeException when it does not
     */
    public void checkValueShapes() {
        for (PropertyDefinition property : properties) {
            PropertyDefinition inherited = parent == null ? null : parent.findProperty(property.label());
            if (inherited == null || inherited.valueShape() == null || property.valueShape() == null) {
                continue;
            }
            if (!property.valueShape().isOrExtends(inherited.valueShape())) {
                throw PropertyRules.invalidOverride(
                        name,
                        property.label(),
                        "value shape " + property.valueShape().id() + " is not "
                                + inherited.valueShape().id() + " or a shape that extends it");
            }
        }
    }

    @Override
    public String toString() {
        return id;
    }

    /** Collects the parts of a shape. */
    public static final class Builder {

        private final PackageInfo packageInfo;
        private final String name;
        private ShapeDefinition parent;
        private String targetClass;
        private String description;
        private boolean sharedTargetClass;
        private boolean dependent;
        private boolean closed;
        private List<String> ignoredProperties = List.of();
        private final List<PropertyDefinition.Builder> properties = new ArrayList<>();
        private final List<String> disallowed = new ArrayList<>();

        private Builder(PackageInfo packageInfo, String name) {
            this.packageInfo = Objects.requireNonNull(packageInfo, "packageInfo");
            this.name = Objects.requireNonNull(name, "name");
        }

        /** The shape to inherit from. */
        public Builder parent(ShapeDefinition value) {
            this.parent = value;
            return this;
        }

        /** The IRI of the class whose nodes have this shape. */
        public Builder targetClass(String value) {
            this.targetClass = value;
            return this;
        }

        /** What the shape describes. */
        public Builder description(String value) {
            this.description = value;
            return this;
        }

        /** Says that other shapes describe nodes of the same class on purpose. */
        public Builder sharedTargetClass() {
            this.sharedTargetClass = true;
            return this;
        }

        /** Says that nodes exist only as part of the node that owns them. */
        public Builder dependent() {
            this.dependent = true;
            return this;
        }

        /** Says that nodes have no properties but the declared ones and these. */
        public Builder closed(String... ignored) {
            this.closed = true;
            this.ignoredProperties = List.of(ignored);
            return this;
        }

        /** Adds a property. */
        public Builder property(PropertyDefinition.Builder property) {
            properties.add(property);
            return this;
        }

        /** Says that nodes have no value for an inherited property. */
        public Builder disallow(String label) {
            disallowed.add(label);
            return this;
        }

        /**
         * Checks the properties against each other and the inherited ones, and builds the shape.
         *
         * @throws ShapeException when a property is declared in a way that cannot work
         */
        public ShapeDefinition build() {
            return new ShapeDefinition(this);
        }
    }

    /** Two paths are the same when they are equal with their prefixes written out. */
    static boolean samePath(PathExpression one, PathExpression other) {
        if (one.equals(other)) {
            return true;
        }
        try {
            return one.expanded().equals(other.expanded());
        } catch (UnknownPrefixException unknown) {
            return false;
        }
    }

    static Supplier<ShapeDefinition> listShape() {
        return () -> RdfListCell_.SHAPE.definition();
    }
}
