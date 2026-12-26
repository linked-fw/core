// Generated from cm.linked.shape.Shape by linked-processor. Do not edit.
package cm.linked.shape;

import cm.linked.query.Ask;
import cm.linked.query.CheckReturnValue;
import cm.linked.query.DeleteResult;
import cm.linked.query.Linked;
import cm.linked.query.Mutation;
import cm.linked.query.NodeData;
import cm.linked.query.NodePath;
import cm.linked.query.NodeReference;
import cm.linked.query.NodeSetPath;
import cm.linked.query.NodeValue;
import cm.linked.query.Route;
import cm.linked.query.Row;
import cm.linked.query.RowView;
import cm.linked.query.ShapeType;
import cm.linked.query.StringExpression;
import cm.linked.query.StringPath;
import cm.linked.query.StringSetPath;
import java.util.Collection;
import java.util.List;
import java.util.function.Function;

/** Queries on nodes with the shape {@link cm.linked.shape.Shape}. */
@ModelOf("cm.linked.shape.Shape")
@CheckReturnValue
public final class Shape_ {

    /** The shape as a value, for casts and for code that works with any shape. */
    public static final ShapeType<cm.linked.shape.Shape, Node, NodeSet, Data> SHAPE =
            new ShapeType<>(define(), cm.linked.shape.Shape.class, Node::new, NodeSet::new, Data::new);

    private static ShapeDefinition define() {
        return ShapeDefinition.builder(new PackageInfo("@_linked/core"), "Shape")
                .result(Result::new)
                .declaredBy("cm.linked.shape.Shape")
                .property(PropertyDefinition.literal("label")
                        .path("http://www.w3.org/2000/01/rdf-schema#label")
                        .single()
                        .text())
                .property(PropertyDefinition.relation("type")
                        .path("http://www.w3.org/1999/02/22-rdf-syntax-ns#type")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition()))
                .build();
    }

    private Shape_() {}

    /** Asks whether a node exists, whatever its shape. */
    public static Ask exists(NodeReference id) {
        return Ask.forNode(id);
    }

    /** Asks whether a node exists, whatever its shape; the id is a full IRI or a prefixed name. */
    public static Ask exists(String id) {
        return Ask.forNode(Linked.iri(id));
    }

    /** Deletes nodes, whatever their shape. */
    public static Mutation<DeleteResult> delete(NodeReference first, NodeReference... more) {
        return Mutation.deleteNodes(first, more);
    }

    /** Deletes nodes, whatever their shape; the ids are full IRIs or prefixed names. */
    public static Mutation<DeleteResult> delete(String first, String... more) {
        return Mutation.deleteNodes(first, more);
    }

    /** Deletes the nodes in a collection, which must not be empty. */
    public static Mutation<DeleteResult> delete(Collection<? extends NodeReference> ids) {
        return Mutation.deleteNodes(ids);
    }

    /** An empty description of a node. */
    public static Data data() {
        return SHAPE.data();
    }

    /** One node, with its properties. */
    public static final class Node extends NodePath<Node> {

        /** The label of the node. */
        public final StringPath label;

        /** For generated models. */
        public Node(Route place) {
            super(place);
            this.label = string("label");
        }

        /** The classes of the node, as nodes with properties of their own. */
        public cm.linked.shape.Shape_.NodeSet type() {
            return new cm.linked.shape.Shape_.NodeSet(to("type"));
        }

        @Override
        protected Node self(Route place) {
            return new Node(place);
        }
    }

    /** A set of nodes, with the properties of its members. */
    public static final class NodeSet extends NodeSetPath<Node, NodeSet> {

        /** The label of the node. */
        public final StringSetPath label;

        /** For generated models. */
        public NodeSet(Route place) {
            super(place);
            this.label = strings("label");
        }

        /** The classes of the node, as nodes with properties of their own. */
        public cm.linked.shape.Shape_.NodeSet type() {
            return new cm.linked.shape.Shape_.NodeSet(to("type"));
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

    /** A description of a node to create, or of changes to one. */
    public static final class Data extends NodeData<Data> {

        private Data(NodeData.State state) {
            super(state);
        }

        /** Sets {@code label}. */
        public Data label(String value) {
            return set("label", value);
        }

        /** Sets {@code label} to something computed. */
        public Data label(StringExpression value) {
            return set("label", value);
        }

        /** Clears {@code label}. */
        public Data unsetLabel() {
            return unset("label");
        }

        /** Sets all values of {@code type}. */
        public Data type(NodeValue... values) {
            return set("type", values);
        }

        /** Sets all values of {@code type}. */
        public Data type(Collection<? extends NodeValue> values) {
            return set("type", values);
        }

        /** Sets {@code type} to one node, described here. */
        public Data type(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("type", List.of(describe.apply(cm.linked.shape.Shape_.data())));
        }

        /** Clears {@code type}. */
        public Data unsetType() {
            return unset("type");
        }

        /** Adds nodes to {@code type}. */
        public Data addType(NodeValue... nodes) {
            return add("type", nodes);
        }

        /** Adds a node to {@code type}, described here. */
        public Data addType(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return add("type", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Takes nodes away from {@code type}. */
        public Data removeType(NodeReference... nodes) {
            return remove("type", nodes);
        }

        @Override
        protected Data self(NodeData.State changed) {
            return new Data(changed);
        }
    }

    private record Result(Row $row) implements cm.linked.shape.Shape, RowView {

        @Override
        public String id() {
            return $row.id();
        }

        @Override
        public java.lang.String label() {
            return $row.get("label", java.lang.String.class);
        }

        @Override
        public java.util.Set<cm.linked.shape.Shape> type() {
            return $row.getSet("type", cm.linked.shape.Shape.class);
        }

        @Override
        public String toString() {
            return $row.toString();
        }
    }

    /** Announces the shape to {@link cm.linked.shape.ShapeRegistry}. */
    public static final class Provider implements ShapeProvider {

        /** For {@link java.util.ServiceLoader}. */
        public Provider() {}

        @Override
        public ShapeDefinition shape() {
            return SHAPE.definition();
        }
    }
}
