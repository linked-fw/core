package cm.linked.query;

import cm.linked.TypedLiteral;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import java.time.temporal.Temporal;

/**
 * Queries on a shape that is only known at run time, such as one from {@link ShapeRegistry}. Properties are named by
 * label, and whoever writes the query says what type they have.
 *
 * <pre>{@code
 * DynamicShape.of("https://linked.cm/shape/crm/Person").select("name", "friends.name");
 * DynamicShape.of(shape).select(p -> p.string("name")).where(p -> p.nodes("friends").size().gt(3));
 * }</pre>
 */
public final class DynamicShape {

    private DynamicShape() {}

    /** The shape with this definition. */
    public static ShapeType<Row, Node, NodeSet, Data> of(ShapeDefinition definition) {
        return new ShapeType<>(definition, Row.class, Node::new, NodeSet::new, Data::new);
    }

    /**
     * The registered shape with this IRI, or the one of the {@link ShapeCatalog} whose scope this runs in.
     *
     * @throws IllegalArgumentException when there is none
     */
    public static ShapeType<Row, Node, NodeSet, Data> of(String shapeId) {
        ShapeCatalog catalog = ShapeCatalog.active().orElse(null);
        if (catalog != null) {
            return catalog.shape(shapeId);
        }
        return of(ShapeRegistry.global()
                .find(shapeId)
                .orElseThrow(() -> new IllegalArgumentException("No shape is registered as " + shapeId + ".")));
    }

    private static String literalOf(ShapeDefinition shape, String label, boolean single) {
        if (shape.property(label).isSingle() != single) {
            throw new IllegalArgumentException("'" + label + "' of " + shape.name() + " has "
                    + (single
                            ? "any number of values; use the method for several."
                            : "one value; use the method for one."));
        }
        return literalOf(shape, label);
    }

    private static String literalOf(ShapeDefinition shape, String label) {
        PropertyDefinition property = shape.property(label);
        if (property.list() || property.valueShape() != null || property.valueClass() != null) {
            throw new IllegalArgumentException("'" + label + "' of " + shape.name() + " is "
                    + (property.list() ? "a list; use list(…)." : "a relation; use node(…) or nodes(…)."));
        }
        return label;
    }

    private static String relation(ShapeDefinition shape, String label) {
        if (shape.property(label).list()) {
            throw new IllegalArgumentException("'" + label + "' of " + shape.name() + " is a list; use list(…).");
        }
        return label;
    }

    private static String listed(ShapeDefinition shape, String label) {
        if (!shape.property(label).list()) {
            throw new IllegalArgumentException("'" + label + "' of " + shape.name() + " is no list.");
        }
        return label;
    }

    /** One node, whose properties are named by label. */
    public static final class Node extends NodePath<Node> {

        private Node(Route place) {
            super(place);
        }

        /** A property with one string. */
        @Override
        public StringPath string(String label) {
            return super.string(literalOf(definition(), label, true));
        }

        /** A property with strings. */
        @Override
        public StringSetPath strings(String label) {
            return super.strings(literalOf(definition(), label, false));
        }

        /** A property with one number. */
        @Override
        public NumberPath number(String label) {
            return super.number(literalOf(definition(), label, true));
        }

        /** A property with numbers. */
        @Override
        public NumberSetPath numbers(String label) {
            return super.numbers(literalOf(definition(), label, false));
        }

        /** A property with one boolean. */
        @Override
        public BooleanPath bool(String label) {
            return super.bool(literalOf(definition(), label, true));
        }

        /** A property with booleans. */
        @Override
        public BooleanSetPath bools(String label) {
            return super.bools(literalOf(definition(), label, false));
        }

        /** A property with one date. */
        @Override
        public <T extends Temporal> DateTimePath<T> dateTime(String label) {
            return super.dateTime(literalOf(definition(), label, true));
        }

        /** A property with dates. */
        @Override
        public <T extends Temporal> DateTimeSetPath<T> dateTimes(String label) {
            return super.dateTimes(literalOf(definition(), label, false));
        }

        /** A property with one literal of a datatype of its own. */
        @Override
        public <T extends TypedLiteral> TypedPath<T> literal(String label) {
            return super.literal(literalOf(definition(), label, true));
        }

        /** A property with literals of a datatype of its own. */
        @Override
        public <T extends TypedLiteral> TypedSetPath<T> literals(String label) {
            return super.literals(literalOf(definition(), label, false));
        }

        /** A property with one literal of any type. */
        @Override
        public AnyPath value(String label) {
            return super.value(literalOf(definition(), label, true));
        }

        /** A property with literals of any type. */
        @Override
        public AnySetPath values(String label) {
            return super.values(literalOf(definition(), label, false));
        }

        /** A property with an ordered list. */
        @Override
        public ListPath list(String label) {
            return super.list(listed(definition(), label));
        }

        /** The one node a relation leads to. */
        public Node node(String label) {
            relation(definition(), label);
            if (!definition().property(label).isSingle()) {
                throw new IllegalArgumentException(
                        "'" + label + "' of " + definition().name() + " leads to any number of nodes; use nodes(…).");
            }
            return new Node(to(label));
        }

        /** The nodes a relation leads to. */
        public NodeSet nodes(String label) {
            relation(definition(), label);
            if (definition().property(label).isSingle()) {
                throw new IllegalArgumentException(
                        "'" + label + "' of " + definition().name() + " leads to one node; use node(…).");
            }
            return new NodeSet(to(label));
        }

        private ShapeDefinition definition() {
            return route.shape;
        }

        @Override
        protected Node self(Route place) {
            return new Node(place);
        }
    }

    /** A set of nodes, whose properties are named by label. */
    public static final class NodeSet extends NodeSetPath<Node, NodeSet> {

        private NodeSet(Route place) {
            super(place);
        }

        /** The strings of the members. */
        @Override
        public StringSetPath strings(String label) {
            return super.strings(literalOf(definition(), label));
        }

        /** The numbers of the members. */
        @Override
        public NumberSetPath numbers(String label) {
            return super.numbers(literalOf(definition(), label));
        }

        /** The booleans of the members. */
        @Override
        public BooleanSetPath bools(String label) {
            return super.bools(literalOf(definition(), label));
        }

        /** The dates of the members. */
        @Override
        public <T extends Temporal> DateTimeSetPath<T> dateTimes(String label) {
            return super.dateTimes(literalOf(definition(), label));
        }

        /** The literals of the members, of a datatype of their own. */
        @Override
        public <T extends TypedLiteral> TypedSetPath<T> literals(String label) {
            return super.literals(literalOf(definition(), label));
        }

        /** A property with literals of any type. */
        @Override
        public AnySetPath values(String label) {
            return super.values(literalOf(definition(), label, false));
        }

        /** The ordered lists of the members. */
        @Override
        public ListPath list(String label) {
            return super.list(listed(definition(), label));
        }

        /** The nodes a relation of the members leads to. */
        public NodeSet nodes(String label) {
            return new NodeSet(to(relation(definition(), label)));
        }

        private ShapeDefinition definition() {
            return route.shape;
        }

        @Override
        protected Node member(Route place) {
            return new Node(place);
        }

        @Override
        protected NodeSet self(Route place) {
            return new NodeSet(place);
        }
    }

    /** A description of a node; {@link #set} and the methods next to it name the properties. */
    public static final class Data extends NodeData<Data> {

        private Data(NodeData.State state) {
            super(state);
        }

        @Override
        protected Data self(NodeData.State changed) {
            return new Data(changed);
        }
    }
}
