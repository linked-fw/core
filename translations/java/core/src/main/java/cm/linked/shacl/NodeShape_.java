// Generated from cm.linked.shacl.NodeShape by linked-processor. Do not edit.
package cm.linked.shacl;

import cm.linked.query.Ask;
import cm.linked.query.BooleanExpression;
import cm.linked.query.BooleanPath;
import cm.linked.query.BooleanSetPath;
import cm.linked.query.CheckReturnValue;
import cm.linked.query.Condition;
import cm.linked.query.ConditionalMutation;
import cm.linked.query.Count;
import cm.linked.query.DeleteResult;
import cm.linked.query.FieldSet;
import cm.linked.query.ListPath;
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
import cm.linked.shape.NodeKind;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeProvider;
import java.util.Collection;
import java.util.List;
import java.util.function.BiFunction;
import java.util.function.Function;

/** Queries on nodes with the shape {@link cm.linked.shacl.NodeShape}. */
@ModelOf("cm.linked.shacl.NodeShape")
@CheckReturnValue
public final class NodeShape_ {

    /** The shape as a value, for casts and for code that works with any shape. */
    public static final ShapeType<cm.linked.shacl.NodeShape, Node, NodeSet, Data> SHAPE =
            new ShapeType<>(define(), cm.linked.shacl.NodeShape.class, Node::new, NodeSet::new, Data::new);

    private static ShapeDefinition define() {
        return ShapeDefinition.builder(new PackageInfo("@_linked/core"), "NodeShape")
                .result(Result::new)
                .parent(cm.linked.shape.Shape_.SHAPE.definition())
                .targetClass("http://www.w3.org/ns/shacl#NodeShape")
                .description("Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)")
                .declaredBy("cm.linked.shacl.NodeShape")
                .property(PropertyDefinition.relation("properties")
                        .path("http://www.w3.org/ns/shacl#property")
                        .valueShape(() -> cm.linked.shacl.PropertyShape_.SHAPE.definition())
                        .contains())
                .property(PropertyDefinition.literal("description")
                        .path("http://www.w3.org/2000/01/rdf-schema#comment")
                        .single()
                        .text())
                .property(PropertyDefinition.relation("type")
                        .path("http://www.w3.org/1999/02/22-rdf-syntax-ns#type")
                        .single()
                        .maxCount(1))
                .property(PropertyDefinition.relation("targetClass")
                        .path("http://www.w3.org/ns/shacl#targetClass")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.relation("targetNode")
                        .path("http://www.w3.org/ns/shacl#targetNode")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition()))
                .property(PropertyDefinition.relation("extends")
                        .path("https://linked.cm/ont/core/isExtending")
                        .valueShape(() -> cm.linked.shacl.NodeShape_.SHAPE.definition()))
                .property(PropertyDefinition.literal("closed")
                        .path("http://www.w3.org/ns/shacl#closed")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#boolean"))
                .property(PropertyDefinition.relation("ignoredProperties")
                        .path("http://www.w3.org/ns/shacl#ignoredProperties")
                        .list())
                .property(PropertyDefinition.literal("dependent")
                        .path("https://linked.cm/ont/core/dependent")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#boolean"))
                .property(PropertyDefinition.literal("sharedTargetClass")
                        .path("https://linked.cm/ont/core/sharedTargetClass")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#boolean"))
                .property(PropertyDefinition.relation("targetObjectsOf")
                        .path("http://www.w3.org/ns/shacl#targetObjectsOf")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition()))
                .property(PropertyDefinition.literal("generated")
                        .path("https://linked.cm/ont/core/generated")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#boolean"))
                .property(PropertyDefinition.relation("generatedShapes")
                        .path("https://linked.cm/ont/core/generatedShape")
                        .valueShape(() -> cm.linked.shacl.NodeShape_.SHAPE.definition())
                        .contains())
                .property(PropertyDefinition.literal("shapeHash")
                        .path("https://linked.cm/ont/core/shapeHash")
                        .single()
                        .datatype("http://www.w3.org/2001/XMLSchema#string"))
                .property(PropertyDefinition.relation("class")
                        .path("http://www.w3.org/ns/shacl#class")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.relation("orShapes")
                        .path("http://www.w3.org/ns/shacl#or")
                        .single()
                        .nodeKind(NodeKind.BLANK_NODE_OR_IRI))
                .property(PropertyDefinition.literal("name")
                        .path("http://www.w3.org/ns/shacl#name")
                        .single()
                        .text())
                .property(PropertyDefinition.relation("targetSubjectsOf")
                        .path("http://www.w3.org/ns/shacl#targetSubjectsOf")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition()))
                .property(PropertyDefinition.literal("deactivated")
                        .path("http://www.w3.org/ns/shacl#deactivated")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#boolean"))
                .property(PropertyDefinition.literal("message")
                        .path("http://www.w3.org/ns/shacl#message")
                        .text())
                .property(PropertyDefinition.relation("severity")
                        .path("http://www.w3.org/ns/shacl#severity")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.relation("andShapes")
                        .path("http://www.w3.org/ns/shacl#and")
                        .single()
                        .nodeKind(NodeKind.BLANK_NODE_OR_IRI))
                .property(PropertyDefinition.relation("xoneShapes")
                        .path("http://www.w3.org/ns/shacl#xone")
                        .single()
                        .nodeKind(NodeKind.BLANK_NODE_OR_IRI))
                .property(PropertyDefinition.relation("notShape")
                        .path("http://www.w3.org/ns/shacl#not")
                        .valueShape(() -> cm.linked.shacl.NodeShape_.SHAPE.definition())
                        .single())
                .build();
    }

    private NodeShape_() {}

    /** Starts a query with nothing selected. */
    public static Select<cm.linked.shacl.NodeShape, Node> select() {
        return SHAPE.select();
    }

    /** Selects one property, or several with {@code fields(…)}. */
    public static Select<cm.linked.shacl.NodeShape, Node> select(Function<? super Node, ? extends Selection> selection) {
        return SHAPE.select(selection);
    }

    /** Selects the fields of a set. */
    public static Select<cm.linked.shacl.NodeShape, Node> select(FieldSet fields) {
        return SHAPE.select(fields);
    }

    /** Selects every property. */
    public static Select<cm.linked.shacl.NodeShape, Node> selectAll() {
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

    /** Creates a node: {@code create(d -> d.description("…"))}. */
    public static Mutation<cm.linked.shacl.NodeShape> create(Function<? super Data, ? extends Data> describe) {
        return SHAPE.create(describe);
    }

    /** Creates a node. */
    public static Mutation<cm.linked.shacl.NodeShape> create(Data node) {
        return SHAPE.create(node);
    }

    /** Changes nodes; say which next, with {@code forId}, {@code where} or {@code forAll}. */
    public static UpdateTarget<cm.linked.shacl.NodeShape, Node> update(Function<? super Data, ? extends Data> describe) {
        return SHAPE.update(describe);
    }

    /** Changes nodes, computing from what they have now: the second parameter is the node as it is. */
    public static UpdateTarget<cm.linked.shacl.NodeShape, Node> update(BiFunction<? super Data, ? super Node, ? extends Data> describe) {
        return SHAPE.update(describe);
    }

    /** Changes nodes. */
    public static UpdateTarget<cm.linked.shacl.NodeShape, Node> update(Data changes) {
        return SHAPE.update(changes);
    }

    /** Changes a node, or creates it when it does not exist; say which next, with {@code forId}. */
    public static UpsertTarget<cm.linked.shacl.NodeShape> upsert(Function<? super Data, ? extends Data> describe) {
        return SHAPE.upsert(describe);
    }

    /** Changes a node, or creates it, computing from what it has now. */
    public static UpsertTarget<cm.linked.shacl.NodeShape> upsert(BiFunction<? super Data, ? super Node, ? extends Data> describe) {
        return SHAPE.upsert(describe);
    }

    /** Changes a node, or creates it. */
    public static UpsertTarget<cm.linked.shacl.NodeShape> upsert(Data changes) {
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

        /** What the shape describes. */
        public final StringPath description;

        /** Whether nodes may have no properties but the declared ones. */
        public final BooleanPath closed;

        /** Properties that a closed shape allows nevertheless. */
        public final ListPath ignoredProperties;

        /** Whether nodes exist only as part of the node that owns them. */
        public final BooleanPath dependent;

        /** Whether other shapes describe nodes of the same class on purpose. */
        public final BooleanPath sharedTargetClass;

        /** Whether the shape was generated from another one. */
        public final BooleanPath generated;

        /** The hash of the shape as it was stored. */
        public final StringPath shapeHash;

        /** The name for people. */
        public final StringPath name;

        /** Whether nodes are not checked. */
        public final BooleanPath deactivated;

        /** What to say about a node that does not fit. */
        public final StringSetPath message;

        /** The label of the node. */
        public final StringPath label;

        /** For generated models. */
        public Node(Route place) {
            super(place);
            this.description = string("description");
            this.closed = bool("closed");
            this.ignoredProperties = list("ignoredProperties");
            this.dependent = bool("dependent");
            this.sharedTargetClass = bool("sharedTargetClass");
            this.generated = bool("generated");
            this.shapeHash = string("shapeHash");
            this.name = string("name");
            this.deactivated = bool("deactivated");
            this.message = strings("message");
            this.label = string("label");
        }

        /** The properties the shape declares. */
        public cm.linked.shacl.PropertyShape_.NodeSet properties() {
            return new cm.linked.shacl.PropertyShape_.NodeSet(to("properties"));
        }

        /** The class of the node. */
        public cm.linked.shape.Shape_.Node type() {
            return new cm.linked.shape.Shape_.Node(to("type"));
        }

        /** The class whose nodes the shape is about. */
        public cm.linked.shape.Shape_.Node targetClass() {
            return new cm.linked.shape.Shape_.Node(to("targetClass"));
        }

        /** Nodes the shape is about. */
        public cm.linked.shape.Shape_.NodeSet targetNode() {
            return new cm.linked.shape.Shape_.NodeSet(to("targetNode"));
        }

        /** The shape this one extends. */
        public cm.linked.shacl.NodeShape_.NodeSet superShapes() {
            return new cm.linked.shacl.NodeShape_.NodeSet(to("extends"));
        }

        /** Properties whose values the shape is about. */
        public cm.linked.shape.Shape_.NodeSet targetObjectsOf() {
            return new cm.linked.shape.Shape_.NodeSet(to("targetObjectsOf"));
        }

        /** The shapes generated from this one. */
        public cm.linked.shacl.NodeShape_.NodeSet generatedShapes() {
            return new cm.linked.shacl.NodeShape_.NodeSet(to("generatedShapes"));
        }

        /** The class the node belongs to. */
        public cm.linked.shape.Shape_.Node valueClass() {
            return new cm.linked.shape.Shape_.Node(to("class"));
        }

        /** A list of shapes of which a node has at least one. */
        public cm.linked.shape.Shape_.Node orShapes() {
            return new cm.linked.shape.Shape_.Node(to("orShapes"));
        }

        /** Properties whose subjects the shape is about. */
        public cm.linked.shape.Shape_.NodeSet targetSubjectsOf() {
            return new cm.linked.shape.Shape_.NodeSet(to("targetSubjectsOf"));
        }

        /** How bad it is when a node does not fit. */
        public cm.linked.shape.Shape_.Node severity() {
            return new cm.linked.shape.Shape_.Node(to("severity"));
        }

        /** A list of shapes that a node has all of. */
        public cm.linked.shape.Shape_.Node andShapes() {
            return new cm.linked.shape.Shape_.Node(to("andShapes"));
        }

        /** A list of shapes of which a node has exactly one. */
        public cm.linked.shape.Shape_.Node xoneShapes() {
            return new cm.linked.shape.Shape_.Node(to("xoneShapes"));
        }

        /** A shape that a node does not have. */
        public cm.linked.shacl.NodeShape_.Node notShape() {
            return new cm.linked.shacl.NodeShape_.Node(to("notShape"));
        }

        @Override
        protected Node self(Route place) {
            return new Node(place);
        }
    }

    /** A set of nodes, with the properties of its members. */
    public static final class NodeSet extends NodeSetPath<Node, NodeSet> {

        /** What the shape describes. */
        public final StringSetPath description;

        /** Whether nodes may have no properties but the declared ones. */
        public final BooleanSetPath closed;

        /** Properties that a closed shape allows nevertheless. */
        public final ListPath ignoredProperties;

        /** Whether nodes exist only as part of the node that owns them. */
        public final BooleanSetPath dependent;

        /** Whether other shapes describe nodes of the same class on purpose. */
        public final BooleanSetPath sharedTargetClass;

        /** Whether the shape was generated from another one. */
        public final BooleanSetPath generated;

        /** The hash of the shape as it was stored. */
        public final StringSetPath shapeHash;

        /** The name for people. */
        public final StringSetPath name;

        /** Whether nodes are not checked. */
        public final BooleanSetPath deactivated;

        /** What to say about a node that does not fit. */
        public final StringSetPath message;

        /** The label of the node. */
        public final StringSetPath label;

        /** For generated models. */
        public NodeSet(Route place) {
            super(place);
            this.description = strings("description");
            this.closed = bools("closed");
            this.ignoredProperties = list("ignoredProperties");
            this.dependent = bools("dependent");
            this.sharedTargetClass = bools("sharedTargetClass");
            this.generated = bools("generated");
            this.shapeHash = strings("shapeHash");
            this.name = strings("name");
            this.deactivated = bools("deactivated");
            this.message = strings("message");
            this.label = strings("label");
        }

        /** The properties the shape declares. */
        public cm.linked.shacl.PropertyShape_.NodeSet properties() {
            return new cm.linked.shacl.PropertyShape_.NodeSet(to("properties"));
        }

        /** The class of the node. */
        public cm.linked.shape.Shape_.NodeSet type() {
            return new cm.linked.shape.Shape_.NodeSet(to("type"));
        }

        /** The class whose nodes the shape is about. */
        public cm.linked.shape.Shape_.NodeSet targetClass() {
            return new cm.linked.shape.Shape_.NodeSet(to("targetClass"));
        }

        /** Nodes the shape is about. */
        public cm.linked.shape.Shape_.NodeSet targetNode() {
            return new cm.linked.shape.Shape_.NodeSet(to("targetNode"));
        }

        /** The shape this one extends. */
        public cm.linked.shacl.NodeShape_.NodeSet superShapes() {
            return new cm.linked.shacl.NodeShape_.NodeSet(to("extends"));
        }

        /** Properties whose values the shape is about. */
        public cm.linked.shape.Shape_.NodeSet targetObjectsOf() {
            return new cm.linked.shape.Shape_.NodeSet(to("targetObjectsOf"));
        }

        /** The shapes generated from this one. */
        public cm.linked.shacl.NodeShape_.NodeSet generatedShapes() {
            return new cm.linked.shacl.NodeShape_.NodeSet(to("generatedShapes"));
        }

        /** The class the node belongs to. */
        public cm.linked.shape.Shape_.NodeSet valueClass() {
            return new cm.linked.shape.Shape_.NodeSet(to("class"));
        }

        /** A list of shapes of which a node has at least one. */
        public cm.linked.shape.Shape_.NodeSet orShapes() {
            return new cm.linked.shape.Shape_.NodeSet(to("orShapes"));
        }

        /** Properties whose subjects the shape is about. */
        public cm.linked.shape.Shape_.NodeSet targetSubjectsOf() {
            return new cm.linked.shape.Shape_.NodeSet(to("targetSubjectsOf"));
        }

        /** How bad it is when a node does not fit. */
        public cm.linked.shape.Shape_.NodeSet severity() {
            return new cm.linked.shape.Shape_.NodeSet(to("severity"));
        }

        /** A list of shapes that a node has all of. */
        public cm.linked.shape.Shape_.NodeSet andShapes() {
            return new cm.linked.shape.Shape_.NodeSet(to("andShapes"));
        }

        /** A list of shapes of which a node has exactly one. */
        public cm.linked.shape.Shape_.NodeSet xoneShapes() {
            return new cm.linked.shape.Shape_.NodeSet(to("xoneShapes"));
        }

        /** A shape that a node does not have. */
        public cm.linked.shacl.NodeShape_.NodeSet notShape() {
            return new cm.linked.shacl.NodeShape_.NodeSet(to("notShape"));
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

        /** Sets all values of {@code properties}. */
        public Data properties(NodeValue... values) {
            return set("properties", values);
        }

        /** Sets all values of {@code properties}. */
        public Data properties(Collection<? extends NodeValue> values) {
            return set("properties", values);
        }

        /** Sets {@code properties} to one node, described here. */
        public Data properties(Function<? super cm.linked.shacl.PropertyShape_.Data, ? extends cm.linked.shacl.PropertyShape_.Data> describe) {
            return set("properties", List.of(describe.apply(cm.linked.shacl.PropertyShape_.data())));
        }

        /** Clears {@code properties}. */
        public Data unsetProperties() {
            return unset("properties");
        }

        /** Adds nodes to {@code properties}. */
        public Data addProperties(NodeValue... nodes) {
            return add("properties", nodes);
        }

        /** Adds a node to {@code properties}, described here. */
        public Data addProperties(Function<? super cm.linked.shacl.PropertyShape_.Data, ? extends cm.linked.shacl.PropertyShape_.Data> describe) {
            return add("properties", describe.apply(cm.linked.shacl.PropertyShape_.data()));
        }

        /** Takes nodes away from {@code properties}. */
        public Data removeProperties(NodeReference... nodes) {
            return remove("properties", nodes);
        }

        /** Sets {@code description}. */
        public Data description(String value) {
            return set("description", value);
        }

        /** Sets {@code description} to something computed. */
        public Data description(StringExpression value) {
            return set("description", value);
        }

        /** Clears {@code description}. */
        public Data unsetDescription() {
            return unset("description");
        }

        /** Sets {@code type}. */
        public Data type(NodeValue value) {
            return set("type", value);
        }

        /** Clears {@code type}. */
        public Data unsetType() {
            return unset("type");
        }

        /** Sets {@code targetClass}. */
        public Data targetClass(NodeValue value) {
            return set("targetClass", value);
        }

        /** Describes the node of {@code targetClass}. */
        public Data targetClass(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("targetClass", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code targetClass}. */
        public Data unsetTargetClass() {
            return unset("targetClass");
        }

        /** Sets all values of {@code targetNode}. */
        public Data targetNode(NodeValue... values) {
            return set("targetNode", values);
        }

        /** Sets all values of {@code targetNode}. */
        public Data targetNode(Collection<? extends NodeValue> values) {
            return set("targetNode", values);
        }

        /** Sets {@code targetNode} to one node, described here. */
        public Data targetNode(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("targetNode", List.of(describe.apply(cm.linked.shape.Shape_.data())));
        }

        /** Clears {@code targetNode}. */
        public Data unsetTargetNode() {
            return unset("targetNode");
        }

        /** Adds nodes to {@code targetNode}. */
        public Data addTargetNode(NodeValue... nodes) {
            return add("targetNode", nodes);
        }

        /** Adds a node to {@code targetNode}, described here. */
        public Data addTargetNode(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return add("targetNode", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Takes nodes away from {@code targetNode}. */
        public Data removeTargetNode(NodeReference... nodes) {
            return remove("targetNode", nodes);
        }

        /** Sets all values of {@code extends}. */
        public Data superShapes(NodeValue... values) {
            return set("extends", values);
        }

        /** Sets all values of {@code extends}. */
        public Data superShapes(Collection<? extends NodeValue> values) {
            return set("extends", values);
        }

        /** Sets {@code extends} to one node, described here. */
        public Data superShapes(Function<? super cm.linked.shacl.NodeShape_.Data, ? extends cm.linked.shacl.NodeShape_.Data> describe) {
            return set("extends", List.of(describe.apply(cm.linked.shacl.NodeShape_.data())));
        }

        /** Clears {@code extends}. */
        public Data unsetSuperShapes() {
            return unset("extends");
        }

        /** Adds nodes to {@code extends}. */
        public Data addSuperShapes(NodeValue... nodes) {
            return add("extends", nodes);
        }

        /** Adds a node to {@code extends}, described here. */
        public Data addSuperShapes(Function<? super cm.linked.shacl.NodeShape_.Data, ? extends cm.linked.shacl.NodeShape_.Data> describe) {
            return add("extends", describe.apply(cm.linked.shacl.NodeShape_.data()));
        }

        /** Takes nodes away from {@code extends}. */
        public Data removeSuperShapes(NodeReference... nodes) {
            return remove("extends", nodes);
        }

        /** Sets {@code closed}. */
        public Data closed(Boolean value) {
            return set("closed", value);
        }

        /** Sets {@code closed} to something computed. */
        public Data closed(BooleanExpression value) {
            return set("closed", value);
        }

        /** Clears {@code closed}. */
        public Data unsetClosed() {
            return unset("closed");
        }

        /** Sets the members of the list {@code ignoredProperties}, in order. */
        public Data ignoredProperties(NodeReference... values) {
            return set("ignoredProperties", values);
        }

        /** Sets the members of the list {@code ignoredProperties}, in order. */
        public Data ignoredProperties(Collection<? extends NodeReference> values) {
            return set("ignoredProperties", values);
        }

        /** Clears {@code ignoredProperties}. */
        public Data unsetIgnoredProperties() {
            return unset("ignoredProperties");
        }

        /** Sets {@code dependent}. */
        public Data dependent(Boolean value) {
            return set("dependent", value);
        }

        /** Sets {@code dependent} to something computed. */
        public Data dependent(BooleanExpression value) {
            return set("dependent", value);
        }

        /** Clears {@code dependent}. */
        public Data unsetDependent() {
            return unset("dependent");
        }

        /** Sets {@code sharedTargetClass}. */
        public Data sharedTargetClass(Boolean value) {
            return set("sharedTargetClass", value);
        }

        /** Sets {@code sharedTargetClass} to something computed. */
        public Data sharedTargetClass(BooleanExpression value) {
            return set("sharedTargetClass", value);
        }

        /** Clears {@code sharedTargetClass}. */
        public Data unsetSharedTargetClass() {
            return unset("sharedTargetClass");
        }

        /** Sets all values of {@code targetObjectsOf}. */
        public Data targetObjectsOf(NodeValue... values) {
            return set("targetObjectsOf", values);
        }

        /** Sets all values of {@code targetObjectsOf}. */
        public Data targetObjectsOf(Collection<? extends NodeValue> values) {
            return set("targetObjectsOf", values);
        }

        /** Sets {@code targetObjectsOf} to one node, described here. */
        public Data targetObjectsOf(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("targetObjectsOf", List.of(describe.apply(cm.linked.shape.Shape_.data())));
        }

        /** Clears {@code targetObjectsOf}. */
        public Data unsetTargetObjectsOf() {
            return unset("targetObjectsOf");
        }

        /** Adds nodes to {@code targetObjectsOf}. */
        public Data addTargetObjectsOf(NodeValue... nodes) {
            return add("targetObjectsOf", nodes);
        }

        /** Adds a node to {@code targetObjectsOf}, described here. */
        public Data addTargetObjectsOf(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return add("targetObjectsOf", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Takes nodes away from {@code targetObjectsOf}. */
        public Data removeTargetObjectsOf(NodeReference... nodes) {
            return remove("targetObjectsOf", nodes);
        }

        /** Sets {@code generated}. */
        public Data generated(Boolean value) {
            return set("generated", value);
        }

        /** Sets {@code generated} to something computed. */
        public Data generated(BooleanExpression value) {
            return set("generated", value);
        }

        /** Clears {@code generated}. */
        public Data unsetGenerated() {
            return unset("generated");
        }

        /** Sets all values of {@code generatedShapes}. */
        public Data generatedShapes(NodeValue... values) {
            return set("generatedShapes", values);
        }

        /** Sets all values of {@code generatedShapes}. */
        public Data generatedShapes(Collection<? extends NodeValue> values) {
            return set("generatedShapes", values);
        }

        /** Sets {@code generatedShapes} to one node, described here. */
        public Data generatedShapes(Function<? super cm.linked.shacl.NodeShape_.Data, ? extends cm.linked.shacl.NodeShape_.Data> describe) {
            return set("generatedShapes", List.of(describe.apply(cm.linked.shacl.NodeShape_.data())));
        }

        /** Clears {@code generatedShapes}. */
        public Data unsetGeneratedShapes() {
            return unset("generatedShapes");
        }

        /** Adds nodes to {@code generatedShapes}. */
        public Data addGeneratedShapes(NodeValue... nodes) {
            return add("generatedShapes", nodes);
        }

        /** Adds a node to {@code generatedShapes}, described here. */
        public Data addGeneratedShapes(Function<? super cm.linked.shacl.NodeShape_.Data, ? extends cm.linked.shacl.NodeShape_.Data> describe) {
            return add("generatedShapes", describe.apply(cm.linked.shacl.NodeShape_.data()));
        }

        /** Takes nodes away from {@code generatedShapes}. */
        public Data removeGeneratedShapes(NodeReference... nodes) {
            return remove("generatedShapes", nodes);
        }

        /** Sets {@code shapeHash}. */
        public Data shapeHash(String value) {
            return set("shapeHash", value);
        }

        /** Sets {@code shapeHash} to something computed. */
        public Data shapeHash(StringExpression value) {
            return set("shapeHash", value);
        }

        /** Clears {@code shapeHash}. */
        public Data unsetShapeHash() {
            return unset("shapeHash");
        }

        /** Sets {@code class}. */
        public Data valueClass(NodeValue value) {
            return set("class", value);
        }

        /** Describes the node of {@code class}. */
        public Data valueClass(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("class", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code class}. */
        public Data unsetValueClass() {
            return unset("class");
        }

        /** Sets {@code orShapes}. */
        public Data orShapes(NodeValue value) {
            return set("orShapes", value);
        }

        /** Clears {@code orShapes}. */
        public Data unsetOrShapes() {
            return unset("orShapes");
        }

        /** Sets {@code name}. */
        public Data name(String value) {
            return set("name", value);
        }

        /** Sets {@code name} to something computed. */
        public Data name(StringExpression value) {
            return set("name", value);
        }

        /** Clears {@code name}. */
        public Data unsetName() {
            return unset("name");
        }

        /** Sets all values of {@code targetSubjectsOf}. */
        public Data targetSubjectsOf(NodeValue... values) {
            return set("targetSubjectsOf", values);
        }

        /** Sets all values of {@code targetSubjectsOf}. */
        public Data targetSubjectsOf(Collection<? extends NodeValue> values) {
            return set("targetSubjectsOf", values);
        }

        /** Sets {@code targetSubjectsOf} to one node, described here. */
        public Data targetSubjectsOf(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("targetSubjectsOf", List.of(describe.apply(cm.linked.shape.Shape_.data())));
        }

        /** Clears {@code targetSubjectsOf}. */
        public Data unsetTargetSubjectsOf() {
            return unset("targetSubjectsOf");
        }

        /** Adds nodes to {@code targetSubjectsOf}. */
        public Data addTargetSubjectsOf(NodeValue... nodes) {
            return add("targetSubjectsOf", nodes);
        }

        /** Adds a node to {@code targetSubjectsOf}, described here. */
        public Data addTargetSubjectsOf(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return add("targetSubjectsOf", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Takes nodes away from {@code targetSubjectsOf}. */
        public Data removeTargetSubjectsOf(NodeReference... nodes) {
            return remove("targetSubjectsOf", nodes);
        }

        /** Sets {@code deactivated}. */
        public Data deactivated(Boolean value) {
            return set("deactivated", value);
        }

        /** Sets {@code deactivated} to something computed. */
        public Data deactivated(BooleanExpression value) {
            return set("deactivated", value);
        }

        /** Clears {@code deactivated}. */
        public Data unsetDeactivated() {
            return unset("deactivated");
        }

        /** Sets all values of {@code message}. */
        public Data message(String... values) {
            return set("message", values);
        }

        /** Sets all values of {@code message}. */
        public Data message(Collection<? extends String> values) {
            return set("message", values);
        }

        /** Sets {@code message} to something computed. */
        public Data message(StringExpression value) {
            return set("message", value);
        }

        /** Clears {@code message}. */
        public Data unsetMessage() {
            return unset("message");
        }

        /** Sets {@code severity}. */
        public Data severity(NodeValue value) {
            return set("severity", value);
        }

        /** Describes the node of {@code severity}. */
        public Data severity(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("severity", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code severity}. */
        public Data unsetSeverity() {
            return unset("severity");
        }

        /** Sets {@code andShapes}. */
        public Data andShapes(NodeValue value) {
            return set("andShapes", value);
        }

        /** Clears {@code andShapes}. */
        public Data unsetAndShapes() {
            return unset("andShapes");
        }

        /** Sets {@code xoneShapes}. */
        public Data xoneShapes(NodeValue value) {
            return set("xoneShapes", value);
        }

        /** Clears {@code xoneShapes}. */
        public Data unsetXoneShapes() {
            return unset("xoneShapes");
        }

        /** Sets {@code notShape}. */
        public Data notShape(NodeValue value) {
            return set("notShape", value);
        }

        /** Describes the node of {@code notShape}. */
        public Data notShape(Function<? super cm.linked.shacl.NodeShape_.Data, ? extends cm.linked.shacl.NodeShape_.Data> describe) {
            return set("notShape", describe.apply(cm.linked.shacl.NodeShape_.data()));
        }

        /** Clears {@code notShape}. */
        public Data unsetNotShape() {
            return unset("notShape");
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

        @Override
        protected Data self(NodeData.State changed) {
            return new Data(changed);
        }
    }

    private record Result(Row $row) implements cm.linked.shacl.NodeShape, RowView {

        @Override
        public String id() {
            return $row.id();
        }

        @Override
        public java.util.Set<cm.linked.shacl.PropertyShape> properties() {
            return $row.getSet("properties", cm.linked.shacl.PropertyShape.class);
        }

        @Override
        public java.lang.String description() {
            return $row.get("description", java.lang.String.class);
        }

        @Override
        public java.util.Set<cm.linked.shape.Shape> type() {
            return $row.getSet("type", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shape.Shape targetClass() {
            return $row.get("targetClass", cm.linked.shape.Shape.class);
        }

        @Override
        public java.util.Set<cm.linked.shape.Shape> targetNode() {
            return $row.getSet("targetNode", cm.linked.shape.Shape.class);
        }

        @Override
        public java.util.Set<cm.linked.shacl.NodeShape> superShapes() {
            return $row.getSet("extends", cm.linked.shacl.NodeShape.class);
        }

        @Override
        public java.lang.Boolean closed() {
            return $row.get("closed", java.lang.Boolean.class);
        }

        @Override
        public java.util.List<cm.linked.shape.Shape> ignoredProperties() {
            return $row.getList("ignoredProperties", cm.linked.shape.Shape.class);
        }

        @Override
        public java.lang.Boolean dependent() {
            return $row.get("dependent", java.lang.Boolean.class);
        }

        @Override
        public java.lang.Boolean sharedTargetClass() {
            return $row.get("sharedTargetClass", java.lang.Boolean.class);
        }

        @Override
        public java.util.Set<cm.linked.shape.Shape> targetObjectsOf() {
            return $row.getSet("targetObjectsOf", cm.linked.shape.Shape.class);
        }

        @Override
        public java.lang.Boolean generated() {
            return $row.get("generated", java.lang.Boolean.class);
        }

        @Override
        public java.util.Set<cm.linked.shacl.NodeShape> generatedShapes() {
            return $row.getSet("generatedShapes", cm.linked.shacl.NodeShape.class);
        }

        @Override
        public java.lang.String shapeHash() {
            return $row.get("shapeHash", java.lang.String.class);
        }

        @Override
        public cm.linked.shape.Shape valueClass() {
            return $row.get("class", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shape.Shape orShapes() {
            return $row.get("orShapes", cm.linked.shape.Shape.class);
        }

        @Override
        public java.lang.String name() {
            return $row.get("name", java.lang.String.class);
        }

        @Override
        public java.util.Set<cm.linked.shape.Shape> targetSubjectsOf() {
            return $row.getSet("targetSubjectsOf", cm.linked.shape.Shape.class);
        }

        @Override
        public java.lang.Boolean deactivated() {
            return $row.get("deactivated", java.lang.Boolean.class);
        }

        @Override
        public java.util.Set<java.lang.String> message() {
            return $row.getSet("message", java.lang.String.class);
        }

        @Override
        public cm.linked.shape.Shape severity() {
            return $row.get("severity", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shape.Shape andShapes() {
            return $row.get("andShapes", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shape.Shape xoneShapes() {
            return $row.get("xoneShapes", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shacl.NodeShape notShape() {
            return $row.get("notShape", cm.linked.shacl.NodeShape.class);
        }

        @Override
        public java.lang.String label() {
            return $row.get("label", java.lang.String.class);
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
