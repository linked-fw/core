package cm.linked.shape;

import cm.linked.UnknownPrefixException;
import cm.linked.query.Row;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * The metadata of a shape. The generated model holds that of its shape ({@code Person_.SHAPE.definition()}), and {@link
 * ShapeRegistry} finds all of them.
 */
public final class ShapeDefinition implements ShapeSource {

    private final PackageInfo packageInfo;
    private final Function<Row, ? extends Shape> result;
    private final String name;
    private final String id;
    private final ShapeCatalog catalog;
    private final ShapeDefinition parent;
    private final String targetClass;
    private final String description;
    private final boolean sharedTargetClass;
    private final boolean dependent;
    private final Boolean closed;
    private final List<String> ignoredProperties;
    private final String displayName;
    private final List<String> targetSubjectsOf;
    private final Boolean deactivated;
    private final List<String> message;
    private final String severity;
    private final List<String> andShapes;
    private final List<String> xoneShapes;
    private final String notShape;
    private final String declaredBy;
    private final boolean discovered;
    private final List<PropertyDefinition> properties;

    private ShapeDefinition(Builder builder) {
        this.packageInfo = builder.packageInfo;
        this.name = builder.name;
        this.result = builder.result;
        this.id = builder.id == null ? packageInfo.shapeIri(name) : builder.id;
        this.catalog = builder.catalog;
        this.parent = builder.parent;
        this.targetClass = builder.targetClass == null && parent != null && catalog == null
                ? parent.targetClass
                : builder.targetClass;
        this.description = builder.description;
        this.sharedTargetClass = builder.sharedTargetClass;
        this.dependent = builder.dependent;
        this.closed = builder.closed;
        this.ignoredProperties = List.copyOf(builder.ignoredProperties);
        this.displayName = builder.displayName;
        this.targetSubjectsOf = List.copyOf(builder.targetSubjectsOf);
        this.deactivated = builder.deactivated;
        this.message = List.copyOf(builder.message);
        this.severity = builder.severity;
        this.andShapes = List.copyOf(builder.andShapes);
        this.xoneShapes = List.copyOf(builder.xoneShapes);
        this.notShape = builder.notShape;
        this.declaredBy = builder.declaredBy;
        this.discovered = builder.discovered;
        List<PropertyDefinition> own = new ArrayList<>();
        for (Declaration declared : builder.properties) {
            if (catalog != null) {
                // Data is taken as it is: whoever made it has filled in what is inherited.
                PropertyRules.checkLabel(declared.property().label);
                own.add(new PropertyDefinition(declared.property(), id, this));
                continue;
            }
            PropertyDefinition.Builder property = declared.property() == null
                    ? PropertyRules.disallowed(declared.disallowed(), name, parent)
                    : PropertyRules.complete(declared.property(), name, parent);
            own.add(new PropertyDefinition(property, id, this));
        }
        for (int i = 0; i < own.size(); i++) {
            String label = own.get(i).label();
            if (own.stream().limit(i).anyMatch(property -> property.label().equals(label))) {
                throw new ShapeException(label, "Shape " + name + " declares two properties '" + label + "'.");
            }
        }
        this.properties = List.copyOf(own);
    }

    static ShapeDefinition of(ShapeSource source) {
        return Objects.requireNonNull(source, "The shape must not be null.").definition();
    }

    /** Starts the definition of a shape. */
    public static Builder builder(PackageInfo packageInfo, String name) {
        return new Builder(packageInfo, name);
    }

    @Override
    public ShapeDefinition definition() {
        return this;
    }

    /** The catalog the shape belongs to, or {@code null} when it comes from code. */
    public ShapeCatalog catalog() {
        return catalog;
    }

    /** Whether there is an interface for the shape, which rows can be given as. */
    public boolean hasResult() {
        return result != null;
    }

    /** Whether a row can be given as this interface: that of the shape or one it extends. True when that is not known. */
    public boolean canBe(Class<?> type) {
        if (declaredBy == null) {
            return true;
        }
        try {
            return type.isAssignableFrom(Class.forName(declaredBy, false, type.getClassLoader()));
        } catch (ClassNotFoundException | LinkageError nested) {
            return true;
        }
    }

    /**
     * A row of an answer as the interface of the shape.
     *
     * @throws IllegalStateException when the shape has none, as one that was made at run time
     */
    public Shape result(Row row) {
        if (result == null) {
            throw new IllegalStateException("The shape " + name + " has no interface in this application.");
        }
        return result.apply(row);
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

    /** The shapes this one extends, directly or not: the nearest first, {@link Shape} last. */
    public List<ShapeDefinition> superShapes() {
        List<ShapeDefinition> found = new ArrayList<>();
        for (ShapeDefinition shape = parent; shape != null; shape = shape.parent) {
            found.add(shape);
        }
        return List.copyOf(found);
    }

    /** The IRI of the class whose nodes have this shape: its own, or that of the nearest shape it extends, or {@code null}. */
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
        return Boolean.TRUE.equals(closed);
    }

    /** Whether {@link #closed()} is stated, true or false, which a stored shape shows. */
    Boolean statedClosed() {
        return closed;
    }

    /** The IRIs of the properties a {@link #closed()} shape allows nevertheless. */
    public List<String> ignoredProperties() {
        return ignoredProperties;
    }

    /** The name for people, or {@code null}. */
    public String displayName() {
        return displayName;
    }

    /** The IRIs of properties whose subjects have this shape. */
    public List<String> targetSubjectsOf() {
        return targetSubjectsOf;
    }

    /** Whether nodes are not checked. */
    public boolean deactivated() {
        return Boolean.TRUE.equals(deactivated);
    }

    Boolean statedDeactivated() {
        return deactivated;
    }

    /** What to say about a node that does not fit. */
    public List<String> message() {
        return message;
    }

    /** The IRI of how bad it is when a node does not fit, or {@code null}. */
    public String severity() {
        return severity;
    }

    /** The IRIs of shapes that a node has all of. */
    public List<String> andShapes() {
        return andShapes;
    }

    /** The IRIs of shapes of which a node has exactly one. */
    public List<String> xoneShapes() {
        return xoneShapes;
    }

    /** The IRI of a shape that a node does not have, or {@code null}. */
    public String notShape() {
        return notShape;
    }

    /** Who declares the shape, for messages: the interface, when it has one. */
    String declaredBy() {
        return declaredBy == null ? "a definition built by hand" : declaredBy;
    }

    /** Whether {@link ShapeRegistry#global()} should have it: it is generated, and not declared to be left out. */
    boolean isDiscovered() {
        return declaredBy != null && discovered;
    }

    /** Whether both come from the same interface, perhaps loaded twice, or are one definition. */
    boolean isSameAs(ShapeDefinition other) {
        return this == other || declaredBy != null && declaredBy.equals(other.declaredBy);
    }

    /** The properties the shape declares itself, in order. */
    public List<PropertyDefinition> properties() {
        return properties;
    }

    /**
     * The shape's own properties and then those of each shape it extends, nearest first. A property that was declared
     * again to narrow it is there for each declaration; {@link #uniqueProperties()} has the nearest only.
     */
    public List<PropertyDefinition> allProperties() {
        List<PropertyDefinition> all = new ArrayList<>();
        for (ShapeDefinition shape = this; shape != null; shape = shape.parent) {
            all.addAll(shape.properties);
        }
        return List.copyOf(all);
    }

    /** The property for each of {@link #labels()}: what nodes of the shape have. */
    public List<PropertyDefinition> uniqueProperties() {
        return labels().stream().map(this::property).toList();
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
        return "$type".equals(label) ? PropertyDefinition.NODE_TYPE : null;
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

    /**
     * The property with this label that the shape declares itself.
     *
     * @return the property, or {@code null} when there is none
     */
    public PropertyDefinition findOwnProperty(String label) {
        return properties.stream()
                .filter(property -> property.label().equals(label))
                .findFirst()
                .orElse(null);
    }

    /** Whether this extends the given shape, directly or not. No shape extends itself. */
    public boolean isSubShapeOf(ShapeSource other) {
        ShapeDefinition shape = of(other);
        return !shape.id.equals(id) && isOrExtends(shape);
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

    /** A property that is declared, or the label of one that is disallowed: in one list, as their order is kept. */
    private record Declaration(PropertyDefinition.Builder property, String disallowed) {}

    /** Collects the parts of a shape. */
    public static final class Builder {

        private final PackageInfo packageInfo;
        private final String name;
        private String id;
        private ShapeCatalog catalog;
        private Function<Row, ? extends Shape> result;
        private ShapeDefinition parent;
        private String targetClass;
        private String description;
        private boolean sharedTargetClass;
        private boolean dependent;
        private Boolean closed;
        private String displayName;
        private List<String> targetSubjectsOf = List.of();
        private Boolean deactivated;
        private List<String> message = List.of();
        private String severity;
        private List<String> andShapes = List.of();
        private List<String> xoneShapes = List.of();
        private String notShape;
        private String declaredBy;
        private boolean discovered = true;
        private List<String> ignoredProperties = List.of();
        private final List<Declaration> properties = new ArrayList<>();

        private Builder(PackageInfo packageInfo, String name) {
            this.packageInfo = Objects.requireNonNull(packageInfo, "packageInfo");
            this.name = Objects.requireNonNull(name, "name");
        }

        /** For a shape that is data: its IRI is given, and so is everything about its properties. */
        Builder fromCatalog(ShapeCatalog value, String iri) {
            this.catalog = value;
            this.id = iri;
            return this;
        }

        /** For generated models: how a row of an answer is given as the interface of the shape. */
        public Builder result(Function<Row, ? extends Shape> value) {
            this.result = value;
            return this;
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

        /** Says whether nodes have no properties but the declared ones and the ignored ones. */
        public Builder closed(boolean value) {
            this.closed = value;
            return this;
        }

        /** The IRIs of the properties a closed shape allows nevertheless. */
        public Builder ignoredProperties(String... iris) {
            this.ignoredProperties = List.of(iris);
            return this;
        }

        /** The name for people. */
        public Builder displayName(String value) {
            this.displayName = value;
            return this;
        }

        /** The IRIs of properties whose subjects have this shape. */
        public Builder targetSubjectsOf(String... iris) {
            this.targetSubjectsOf = List.of(iris);
            return this;
        }

        /** Says whether nodes are left unchecked. */
        public Builder deactivated(boolean value) {
            this.deactivated = value;
            return this;
        }

        /** What to say about a node that does not fit, in one or more texts. */
        public Builder message(String... texts) {
            this.message = List.of(texts);
            return this;
        }

        /** The IRI of how bad it is when a node does not fit. */
        public Builder severity(String iri) {
            this.severity = iri;
            return this;
        }

        /** The IRIs of shapes that a node has all of. */
        public Builder andShapes(String... iris) {
            this.andShapes = List.of(iris);
            return this;
        }

        /** The IRIs of shapes of which a node has exactly one. */
        public Builder xoneShapes(String... iris) {
            this.xoneShapes = List.of(iris);
            return this;
        }

        /** The IRI of a shape that a node does not have. */
        public Builder notShape(String iri) {
            this.notShape = iri;
            return this;
        }

        /** The interface that declares the shape. Generated models say it, so that messages can. */
        public Builder declaredBy(String typeName) {
            this.declaredBy = typeName;
            return this;
        }

        /** Says that {@link ShapeRegistry#global()} does not have the shape by itself. */
        public Builder notDiscovered() {
            this.discovered = false;
            return this;
        }

        /** Adds a property. */
        public Builder property(PropertyDefinition.Builder property) {
            properties.add(new Declaration(Objects.requireNonNull(property, "property"), null));
            return this;
        }

        /** Says that nodes have no value for an inherited property, which then stands here among the shape's own. */
        public Builder disallow(String label) {
            properties.add(new Declaration(null, Objects.requireNonNull(label, "label")));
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
