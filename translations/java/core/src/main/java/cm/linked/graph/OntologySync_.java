// Generated from cm.linked.graph.OntologySync by linked-processor. Do not edit.
package cm.linked.graph;

import cm.linked.query.Ask;
import cm.linked.query.CheckReturnValue;
import cm.linked.query.Condition;
import cm.linked.query.ConditionalMutation;
import cm.linked.query.Count;
import cm.linked.query.DeleteResult;
import cm.linked.query.FieldSet;
import cm.linked.query.Mutation;
import cm.linked.query.NodeData;
import cm.linked.query.NodePath;
import cm.linked.query.NodeReference;
import cm.linked.query.NodeSetPath;
import cm.linked.query.NodeValue;
import cm.linked.query.Route;
import cm.linked.query.Row;
import cm.linked.query.RowView;
import cm.linked.query.Select;
import cm.linked.query.Selection;
import cm.linked.query.ShapeType;
import cm.linked.query.StringExpression;
import cm.linked.query.StringPath;
import cm.linked.query.StringSetPath;
import cm.linked.query.UpdateTarget;
import cm.linked.query.UpsertTarget;
import cm.linked.shape.ModelOf;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeProvider;
import java.util.Collection;
import java.util.List;
import java.util.function.BiFunction;
import java.util.function.Function;

/** Queries on nodes with the shape {@link cm.linked.graph.OntologySync}. */
@ModelOf("cm.linked.graph.OntologySync")
@CheckReturnValue
public final class OntologySync_ {

    /** The shape as a value, for casts and for code that works with any shape. */
    public static final ShapeType<cm.linked.graph.OntologySync, Node, NodeSet, Data> SHAPE =
            new ShapeType<>(define(), cm.linked.graph.OntologySync.class, Node::new, NodeSet::new, Data::new);

    private static ShapeDefinition define() {
        return ShapeDefinition.builder(new PackageInfo("@_linked/core"), "OntologySync")
                .result(Result::new)
                .parent(cm.linked.shape.Shape_.SHAPE.definition())
                .targetClass("https://linked.cm/ont/core/OntologySync")
                .description("The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)")
                .declaredBy("cm.linked.graph.OntologySync")
                .property(PropertyDefinition.literal("ontologyHash")
                        .path("https://linked.cm/ont/core/ontologyHash")
                        .single()
                        .datatype("http://www.w3.org/2001/XMLSchema#string"))
                .build();
    }

    private OntologySync_() {}

    /** Starts a query with nothing selected. */
    public static Select<cm.linked.graph.OntologySync, Node> select() {
        return SHAPE.select();
    }

    /** Selects one property, or several with {@code fields(…)}. */
    public static Select<cm.linked.graph.OntologySync, Node> select(Function<? super Node, ? extends Selection> selection) {
        return SHAPE.select(selection);
    }

    /** Selects the fields of a set. */
    public static Select<cm.linked.graph.OntologySync, Node> select(FieldSet fields) {
        return SHAPE.select(fields);
    }

    /** Selects every property. */
    public static Select<cm.linked.graph.OntologySync, Node> selectAll() {
        return SHAPE.selectAll();
    }

    /** Every node of this shape, as a set inside a callback of another query. */
    public static NodeSet match() {
        return SHAPE.match();
    }

    /** The nodes of this shape that meet a condition, as a set inside a callback of another query. The condition can use the nodes of that query. */
    public static NodeSet match(Function<? super Node, ? extends Condition> condition) {
        return SHAPE.match(condition);
    }

    /** Asks how many nodes there are. */
    public static Count count() {
        return SHAPE.count();
    }

    /** Asks whether a node of this shape exists. */
    public static Ask exists(NodeReference id) {
        return SHAPE.exists(id);
    }

    /** Asks whether a node of this shape exists; the id is a full IRI or a prefixed name. */
    public static Ask exists(String id) {
        return SHAPE.exists(id);
    }

    /** An empty description of a node. */
    public static Data data() {
        return SHAPE.data();
    }

    /** Creates a node: {@code create(d -> d.ontologyHash("…"))}. */
    public static Mutation<cm.linked.graph.OntologySync> create(Function<? super Data, ? extends Data> describe) {
        return SHAPE.create(describe);
    }

    /** Creates a node. */
    public static Mutation<cm.linked.graph.OntologySync> create(Data node) {
        return SHAPE.create(node);
    }

    /** Changes nodes; say which next, with {@code forId}, {@code where} or {@code forAll}. */
    public static UpdateTarget<cm.linked.graph.OntologySync, Node> update(Function<? super Data, ? extends Data> describe) {
        return SHAPE.update(describe);
    }

    /** Changes nodes, computing from what they have now: the second parameter is the node as it is. */
    public static UpdateTarget<cm.linked.graph.OntologySync, Node> update(BiFunction<? super Data, ? super Node, ? extends Data> describe) {
        return SHAPE.update(describe);
    }

    /** Changes nodes. */
    public static UpdateTarget<cm.linked.graph.OntologySync, Node> update(Data changes) {
        return SHAPE.update(changes);
    }

    /** Changes a node, or creates it when it does not exist; say which next, with {@code forId}. */
    public static UpsertTarget<cm.linked.graph.OntologySync> upsert(Function<? super Data, ? extends Data> describe) {
        return SHAPE.upsert(describe);
    }

    /** Changes a node, or creates it, computing from what it has now. */
    public static UpsertTarget<cm.linked.graph.OntologySync> upsert(BiFunction<? super Data, ? super Node, ? extends Data> describe) {
        return SHAPE.upsert(describe);
    }

    /** Changes a node, or creates it. */
    public static UpsertTarget<cm.linked.graph.OntologySync> upsert(Data changes) {
        return SHAPE.upsert(changes);
    }

    /** Deletes nodes. */
    public static Mutation<DeleteResult> delete(NodeReference first, NodeReference... more) {
        return SHAPE.delete(first, more);
    }

    /** Deletes nodes; the ids are full IRIs or prefixed names. */
    public static Mutation<DeleteResult> delete(String first, String... more) {
        return SHAPE.delete(first, more);
    }

    /** Deletes the nodes in a collection, which must not be empty. */
    public static Mutation<DeleteResult> delete(Collection<? extends NodeReference> ids) {
        return SHAPE.delete(ids);
    }

    /** Deletes every node of this shape, or with {@code where} those that meet a condition. */
    public static ConditionalMutation<Node, DeleteResult> deleteAll() {
        return SHAPE.deleteAll();
    }

    /** Deletes the nodes that meet a condition. */
    public static ConditionalMutation<Node, DeleteResult> deleteWhere(Function<? super Node, ? extends Condition> condition) {
        return SHAPE.deleteWhere(condition);
    }

    /** One node, with its properties. */
    public static final class Node extends NodePath<Node> {

        /** The hash. */
        public final StringPath ontologyHash;

        /** The label of the node. */
        public final StringPath label;

        /** For generated models. */
        public Node(Route place) {
            super(place);
            this.ontologyHash = string("ontologyHash");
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

        /** The hash. */
        public final StringSetPath ontologyHash;

        /** The label of the node. */
        public final StringSetPath label;

        /** For generated models. */
        public NodeSet(Route place) {
            super(place);
            this.ontologyHash = strings("ontologyHash");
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

        /** Sets {@code ontologyHash}. */
        public Data ontologyHash(String value) {
            return set("ontologyHash", value);
        }

        /** Sets {@code ontologyHash} to something computed. */
        public Data ontologyHash(StringExpression value) {
            return set("ontologyHash", value);
        }

        /** Clears {@code ontologyHash}. */
        public Data unsetOntologyHash() {
            return unset("ontologyHash");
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

    private record Result(Row $row) implements cm.linked.graph.OntologySync, RowView {

        @Override
        public String id() {
            return $row.id();
        }

        @Override
        public java.lang.String ontologyHash() {
            return $row.get("ontologyHash", java.lang.String.class);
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
