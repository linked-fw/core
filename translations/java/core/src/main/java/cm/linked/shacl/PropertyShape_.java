// Generated from cm.linked.shacl.PropertyShape by linked-processor. Do not edit.
package cm.linked.shacl;

import cm.linked.query.AnyPath;
import cm.linked.query.AnySetPath;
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
import cm.linked.query.NumberExpression;
import cm.linked.query.NumberPath;
import cm.linked.query.NumberSetPath;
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

/** Queries on nodes with the shape {@link cm.linked.shacl.PropertyShape}. */
@ModelOf("cm.linked.shacl.PropertyShape")
@CheckReturnValue
public final class PropertyShape_ {

    /** The shape as a value, for casts and for code that works with any shape. */
    public static final ShapeType<cm.linked.shacl.PropertyShape, Node, NodeSet, Data> SHAPE =
            new ShapeType<>(define(), cm.linked.shacl.PropertyShape.class, Node::new, NodeSet::new, Data::new);

    private static ShapeDefinition define() {
        return ShapeDefinition.builder(new PackageInfo("@_linked/core"), "PropertyShape")
                .result(Result::new)
                .parent(cm.linked.shape.Shape_.SHAPE.definition())
                .targetClass("http://www.w3.org/ns/shacl#PropertyShape")
                .description("Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)")
                .declaredBy("cm.linked.shacl.PropertyShape")
                .property(PropertyDefinition.relation("path")
                        .path("http://www.w3.org/ns/shacl#path")
                        .single()
                        .nodeKind(NodeKind.BLANK_NODE_OR_IRI))
                .property(PropertyDefinition.relation("valueShape")
                        .path("http://www.w3.org/ns/shacl#node")
                        .valueShape(() -> cm.linked.shacl.NodeShape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.relation("nodeKind")
                        .path("http://www.w3.org/ns/shacl#nodeKind")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.relation("datatype")
                        .path("http://www.w3.org/ns/shacl#datatype")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.literal("maxCount")
                        .path("http://www.w3.org/ns/shacl#maxCount")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#integer"))
                .property(PropertyDefinition.literal("minCount")
                        .path("http://www.w3.org/ns/shacl#minCount")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#integer"))
                .property(PropertyDefinition.literal("name")
                        .path("http://www.w3.org/ns/shacl#name")
                        .single()
                        .text())
                .property(PropertyDefinition.literal("description")
                        .path("http://www.w3.org/ns/shacl#description")
                        .single()
                        .text())
                .property(PropertyDefinition.relation("class")
                        .path("http://www.w3.org/ns/shacl#class")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.untyped("in")
                        .path("http://www.w3.org/ns/shacl#in")
                        .list())
                .property(PropertyDefinition.relation("equalsConstraint")
                        .path("http://www.w3.org/ns/shacl#equals")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.relation("disjoint")
                        .path("http://www.w3.org/ns/shacl#disjoint")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.relation("lessThan")
                        .path("http://www.w3.org/ns/shacl#lessThan")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.relation("lessThanOrEquals")
                        .path("http://www.w3.org/ns/shacl#lessThanOrEquals")
                        .valueShape(() -> cm.linked.shape.Shape_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.untyped("hasValue")
                        .path("http://www.w3.org/ns/shacl#hasValue")
                        .single())
                .property(PropertyDefinition.untyped("defaultValue")
                        .path("http://www.w3.org/ns/shacl#defaultValue")
                        .single())
                .property(PropertyDefinition.literal("minInclusive")
                        .path("http://www.w3.org/ns/shacl#minInclusive")
                        .single()
                        .nodeKind(NodeKind.LITERAL))
                .property(PropertyDefinition.literal("maxInclusive")
                        .path("http://www.w3.org/ns/shacl#maxInclusive")
                        .single()
                        .nodeKind(NodeKind.LITERAL))
                .property(PropertyDefinition.literal("minExclusive")
                        .path("http://www.w3.org/ns/shacl#minExclusive")
                        .single()
                        .nodeKind(NodeKind.LITERAL))
                .property(PropertyDefinition.literal("maxExclusive")
                        .path("http://www.w3.org/ns/shacl#maxExclusive")
                        .single()
                        .nodeKind(NodeKind.LITERAL))
                .property(PropertyDefinition.literal("minLength")
                        .path("http://www.w3.org/ns/shacl#minLength")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#integer"))
                .property(PropertyDefinition.literal("maxLength")
                        .path("http://www.w3.org/ns/shacl#maxLength")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#integer"))
                .property(PropertyDefinition.literal("pattern")
                        .path("http://www.w3.org/ns/shacl#pattern")
                        .single()
                        .datatype("http://www.w3.org/2001/XMLSchema#string"))
                .property(PropertyDefinition.literal("order")
                        .path("http://www.w3.org/ns/shacl#order")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#integer"))
                .property(PropertyDefinition.relation("group")
                        .path("http://www.w3.org/ns/shacl#group")
                        .valueShape(() -> cm.linked.shacl.PropertyGroup_.SHAPE.definition())
                        .single())
                .property(PropertyDefinition.literal("displayRank")
                        .path("https://linked.cm/ont/core/displayRank")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#integer"))
                .property(PropertyDefinition.literal("displayHidden")
                        .path("https://linked.cm/ont/core/displayHidden")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#boolean"))
                .property(PropertyDefinition.literal("contains")
                        .path("https://linked.cm/ont/core/contains")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#boolean"))
                .property(PropertyDefinition.relation("qualifiedValueShape")
                        .path("http://www.w3.org/ns/shacl#qualifiedValueShape")
                        .valueShape(() -> cm.linked.shacl.NodeShape_.SHAPE.definition())
                        .single()
                        .nodeKind(NodeKind.BLANK_NODE_OR_IRI))
                .property(PropertyDefinition.literal("qualifiedMaxCount")
                        .path("http://www.w3.org/ns/shacl#qualifiedMaxCount")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#integer"))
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
                .property(PropertyDefinition.literal("flags")
                        .path("http://www.w3.org/ns/shacl#flags")
                        .single()
                        .datatype("http://www.w3.org/2001/XMLSchema#string"))
                .property(PropertyDefinition.relation("languageIn")
                        .path("http://www.w3.org/ns/shacl#languageIn")
                        .valueShape(() -> cm.linked.shape.RdfListCell_.SHAPE.definition())
                        .single()
                        .contains())
                .property(PropertyDefinition.literal("uniqueLang")
                        .path("http://www.w3.org/ns/shacl#uniqueLang")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#boolean"))
                .property(PropertyDefinition.literal("qualifiedMinCount")
                        .path("http://www.w3.org/ns/shacl#qualifiedMinCount")
                        .single()
                        .inferredDatatype("http://www.w3.org/2001/XMLSchema#integer"))
                .property(PropertyDefinition.relation("properties")
                        .path("http://www.w3.org/ns/shacl#property")
                        .valueShape(() -> cm.linked.shacl.PropertyShape_.SHAPE.definition())
                        .contains())
                .build();
    }

    private PropertyShape_() {}

    /** Starts a query with nothing selected. */
    public static Select<cm.linked.shacl.PropertyShape, Node> select() {
        return SHAPE.select();
    }

    /** Selects one property, or several with {@code fields(…)}. */
    public static Select<cm.linked.shacl.PropertyShape, Node> select(Function<? super Node, ? extends Selection> selection) {
        return SHAPE.select(selection);
    }

    /** Selects the fields of a set. */
    public static Select<cm.linked.shacl.PropertyShape, Node> select(FieldSet fields) {
        return SHAPE.select(fields);
    }

    /** Selects every property. */
    public static Select<cm.linked.shacl.PropertyShape, Node> selectAll() {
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

    /** Creates a node: {@code create(d -> d.name("…"))}. */
    public static Mutation<cm.linked.shacl.PropertyShape> create(Function<? super Data, ? extends Data> describe) {
        return SHAPE.create(describe);
    }

    /** Creates a node. */
    public static Mutation<cm.linked.shacl.PropertyShape> create(Data node) {
        return SHAPE.create(node);
    }

    /** Changes nodes; say which next, with {@code forId}, {@code where} or {@code forAll}. */
    public static UpdateTarget<cm.linked.shacl.PropertyShape, Node> update(Function<? super Data, ? extends Data> describe) {
        return SHAPE.update(describe);
    }

    /** Changes nodes, computing from what they have now: the second parameter is the node as it is. */
    public static UpdateTarget<cm.linked.shacl.PropertyShape, Node> update(BiFunction<? super Data, ? super Node, ? extends Data> describe) {
        return SHAPE.update(describe);
    }

    /** Changes nodes. */
    public static UpdateTarget<cm.linked.shacl.PropertyShape, Node> update(Data changes) {
        return SHAPE.update(changes);
    }

    /** Changes a node, or creates it when it does not exist; say which next, with {@code forId}. */
    public static UpsertTarget<cm.linked.shacl.PropertyShape> upsert(Function<? super Data, ? extends Data> describe) {
        return SHAPE.upsert(describe);
    }

    /** Changes a node, or creates it, computing from what it has now. */
    public static UpsertTarget<cm.linked.shacl.PropertyShape> upsert(BiFunction<? super Data, ? super Node, ? extends Data> describe) {
        return SHAPE.upsert(describe);
    }

    /** Changes a node, or creates it. */
    public static UpsertTarget<cm.linked.shacl.PropertyShape> upsert(Data changes) {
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

        /** The greatest number of values. */
        public final NumberPath maxCount;

        /** The least number of values. */
        public final NumberPath minCount;

        /** The name for people. */
        public final StringPath name;

        /** What the property means. */
        public final StringPath description;

        /** The allowed values, in order. */
        public final ListPath in;

        /** The least value. */
        public final AnyPath minInclusive;

        /** The greatest value. */
        public final AnyPath maxInclusive;

        /** The number that values must exceed. */
        public final AnyPath minExclusive;

        /** The number that values must stay below. */
        public final AnyPath maxExclusive;

        /** The least length of a value. */
        public final NumberPath minLength;

        /** The greatest length of a value. */
        public final NumberPath maxLength;

        /** The regular expression that values match. */
        public final StringPath pattern;

        /** The position among the properties when shown. */
        public final NumberPath order;

        /** How important the property is for a short display. */
        public final NumberPath displayRank;

        /** Whether displays leave the property out. */
        public final BooleanPath displayHidden;

        /** Whether the values are part of the node. */
        public final BooleanPath contains;

        /** The greatest number of values with #qualifiedValueShape(). */
        public final NumberPath qualifiedMaxCount;

        /** Whether the values are not checked. */
        public final BooleanPath deactivated;

        /** What to say about values that do not fit. */
        public final StringSetPath message;

        /** The flags of #pattern(). */
        public final StringPath flags;

        /** Whether each language has at most one value. */
        public final BooleanPath uniqueLang;

        /** The least number of values with #qualifiedValueShape(). */
        public final NumberPath qualifiedMinCount;

        /** The label of the node. */
        public final StringPath label;

        /** For generated models. */
        public Node(Route place) {
            super(place);
            this.maxCount = number("maxCount");
            this.minCount = number("minCount");
            this.name = string("name");
            this.description = string("description");
            this.in = list("in");
            this.minInclusive = value("minInclusive");
            this.maxInclusive = value("maxInclusive");
            this.minExclusive = value("minExclusive");
            this.maxExclusive = value("maxExclusive");
            this.minLength = number("minLength");
            this.maxLength = number("maxLength");
            this.pattern = string("pattern");
            this.order = number("order");
            this.displayRank = number("displayRank");
            this.displayHidden = bool("displayHidden");
            this.contains = bool("contains");
            this.qualifiedMaxCount = number("qualifiedMaxCount");
            this.deactivated = bool("deactivated");
            this.message = strings("message");
            this.flags = string("flags");
            this.uniqueLang = bool("uniqueLang");
            this.qualifiedMinCount = number("qualifiedMinCount");
            this.label = string("label");
        }

        /** The path from the node to the values. */
        public cm.linked.shape.Shape_.Node path() {
            return new cm.linked.shape.Shape_.Node(to("path"));
        }

        /** The shape of the values. */
        public cm.linked.shacl.NodeShape_.Node valueShape() {
            return new cm.linked.shacl.NodeShape_.Node(to("valueShape"));
        }

        /** What the values can be. */
        public cm.linked.shape.Shape_.Node nodeKind() {
            return new cm.linked.shape.Shape_.Node(to("nodeKind"));
        }

        /** The datatype of the values. */
        public cm.linked.shape.Shape_.Node datatype() {
            return new cm.linked.shape.Shape_.Node(to("datatype"));
        }

        /** The class of the values. */
        public cm.linked.shape.Shape_.Node valueClass() {
            return new cm.linked.shape.Shape_.Node(to("class"));
        }

        /** A property with the same values. */
        public cm.linked.shape.Shape_.Node equalsConstraint() {
            return new cm.linked.shape.Shape_.Node(to("equalsConstraint"));
        }

        /** A property that shares no value with this one. */
        public cm.linked.shape.Shape_.Node disjoint() {
            return new cm.linked.shape.Shape_.Node(to("disjoint"));
        }

        /** A property whose values are all greater. */
        public cm.linked.shape.Shape_.Node lessThan() {
            return new cm.linked.shape.Shape_.Node(to("lessThan"));
        }

        /** A property whose values are all greater or the same. */
        public cm.linked.shape.Shape_.Node lessThanOrEquals() {
            return new cm.linked.shape.Shape_.Node(to("lessThanOrEquals"));
        }

        /** A value that must be among the values. */
        public cm.linked.shape.Shape_.Node hasValue() {
            return new cm.linked.shape.Shape_.Node(to("hasValue"));
        }

        /** The value to assume when there is none. */
        public cm.linked.shape.Shape_.Node defaultValue() {
            return new cm.linked.shape.Shape_.Node(to("defaultValue"));
        }

        /** The group the property is shown in. */
        public cm.linked.shacl.PropertyGroup_.Node group() {
            return new cm.linked.shacl.PropertyGroup_.Node(to("group"));
        }

        /** The shape that #qualifiedMaxCount() counts values of. */
        public cm.linked.shacl.NodeShape_.Node qualifiedValueShape() {
            return new cm.linked.shacl.NodeShape_.Node(to("qualifiedValueShape"));
        }

        /** How bad it is when a value does not fit. */
        public cm.linked.shape.Shape_.Node severity() {
            return new cm.linked.shape.Shape_.Node(to("severity"));
        }

        /** A list of the languages a value may be in. */
        public cm.linked.shape.RdfListCell_.Node languageIn() {
            return new cm.linked.shape.RdfListCell_.Node(to("languageIn"));
        }

        /** The shapes of properties of the values. */
        public cm.linked.shacl.PropertyShape_.NodeSet properties() {
            return new cm.linked.shacl.PropertyShape_.NodeSet(to("properties"));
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

        /** The greatest number of values. */
        public final NumberSetPath maxCount;

        /** The least number of values. */
        public final NumberSetPath minCount;

        /** The name for people. */
        public final StringSetPath name;

        /** What the property means. */
        public final StringSetPath description;

        /** The allowed values, in order. */
        public final ListPath in;

        /** The least value. */
        public final AnySetPath minInclusive;

        /** The greatest value. */
        public final AnySetPath maxInclusive;

        /** The number that values must exceed. */
        public final AnySetPath minExclusive;

        /** The number that values must stay below. */
        public final AnySetPath maxExclusive;

        /** The least length of a value. */
        public final NumberSetPath minLength;

        /** The greatest length of a value. */
        public final NumberSetPath maxLength;

        /** The regular expression that values match. */
        public final StringSetPath pattern;

        /** The position among the properties when shown. */
        public final NumberSetPath order;

        /** How important the property is for a short display. */
        public final NumberSetPath displayRank;

        /** Whether displays leave the property out. */
        public final BooleanSetPath displayHidden;

        /** Whether the values are part of the node. */
        public final BooleanSetPath contains;

        /** The greatest number of values with #qualifiedValueShape(). */
        public final NumberSetPath qualifiedMaxCount;

        /** Whether the values are not checked. */
        public final BooleanSetPath deactivated;

        /** What to say about values that do not fit. */
        public final StringSetPath message;

        /** The flags of #pattern(). */
        public final StringSetPath flags;

        /** Whether each language has at most one value. */
        public final BooleanSetPath uniqueLang;

        /** The least number of values with #qualifiedValueShape(). */
        public final NumberSetPath qualifiedMinCount;

        /** The label of the node. */
        public final StringSetPath label;

        /** For generated models. */
        public NodeSet(Route place) {
            super(place);
            this.maxCount = numbers("maxCount");
            this.minCount = numbers("minCount");
            this.name = strings("name");
            this.description = strings("description");
            this.in = list("in");
            this.minInclusive = values("minInclusive");
            this.maxInclusive = values("maxInclusive");
            this.minExclusive = values("minExclusive");
            this.maxExclusive = values("maxExclusive");
            this.minLength = numbers("minLength");
            this.maxLength = numbers("maxLength");
            this.pattern = strings("pattern");
            this.order = numbers("order");
            this.displayRank = numbers("displayRank");
            this.displayHidden = bools("displayHidden");
            this.contains = bools("contains");
            this.qualifiedMaxCount = numbers("qualifiedMaxCount");
            this.deactivated = bools("deactivated");
            this.message = strings("message");
            this.flags = strings("flags");
            this.uniqueLang = bools("uniqueLang");
            this.qualifiedMinCount = numbers("qualifiedMinCount");
            this.label = strings("label");
        }

        /** The path from the node to the values. */
        public cm.linked.shape.Shape_.NodeSet path() {
            return new cm.linked.shape.Shape_.NodeSet(to("path"));
        }

        /** The shape of the values. */
        public cm.linked.shacl.NodeShape_.NodeSet valueShape() {
            return new cm.linked.shacl.NodeShape_.NodeSet(to("valueShape"));
        }

        /** What the values can be. */
        public cm.linked.shape.Shape_.NodeSet nodeKind() {
            return new cm.linked.shape.Shape_.NodeSet(to("nodeKind"));
        }

        /** The datatype of the values. */
        public cm.linked.shape.Shape_.NodeSet datatype() {
            return new cm.linked.shape.Shape_.NodeSet(to("datatype"));
        }

        /** The class of the values. */
        public cm.linked.shape.Shape_.NodeSet valueClass() {
            return new cm.linked.shape.Shape_.NodeSet(to("class"));
        }

        /** A property with the same values. */
        public cm.linked.shape.Shape_.NodeSet equalsConstraint() {
            return new cm.linked.shape.Shape_.NodeSet(to("equalsConstraint"));
        }

        /** A property that shares no value with this one. */
        public cm.linked.shape.Shape_.NodeSet disjoint() {
            return new cm.linked.shape.Shape_.NodeSet(to("disjoint"));
        }

        /** A property whose values are all greater. */
        public cm.linked.shape.Shape_.NodeSet lessThan() {
            return new cm.linked.shape.Shape_.NodeSet(to("lessThan"));
        }

        /** A property whose values are all greater or the same. */
        public cm.linked.shape.Shape_.NodeSet lessThanOrEquals() {
            return new cm.linked.shape.Shape_.NodeSet(to("lessThanOrEquals"));
        }

        /** A value that must be among the values. */
        public cm.linked.shape.Shape_.NodeSet hasValue() {
            return new cm.linked.shape.Shape_.NodeSet(to("hasValue"));
        }

        /** The value to assume when there is none. */
        public cm.linked.shape.Shape_.NodeSet defaultValue() {
            return new cm.linked.shape.Shape_.NodeSet(to("defaultValue"));
        }

        /** The group the property is shown in. */
        public cm.linked.shacl.PropertyGroup_.NodeSet group() {
            return new cm.linked.shacl.PropertyGroup_.NodeSet(to("group"));
        }

        /** The shape that #qualifiedMaxCount() counts values of. */
        public cm.linked.shacl.NodeShape_.NodeSet qualifiedValueShape() {
            return new cm.linked.shacl.NodeShape_.NodeSet(to("qualifiedValueShape"));
        }

        /** How bad it is when a value does not fit. */
        public cm.linked.shape.Shape_.NodeSet severity() {
            return new cm.linked.shape.Shape_.NodeSet(to("severity"));
        }

        /** A list of the languages a value may be in. */
        public cm.linked.shape.RdfListCell_.NodeSet languageIn() {
            return new cm.linked.shape.RdfListCell_.NodeSet(to("languageIn"));
        }

        /** The shapes of properties of the values. */
        public cm.linked.shacl.PropertyShape_.NodeSet properties() {
            return new cm.linked.shacl.PropertyShape_.NodeSet(to("properties"));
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

        /** Sets {@code path}. */
        public Data path(NodeValue value) {
            return set("path", value);
        }

        /** Clears {@code path}. */
        public Data unsetPath() {
            return unset("path");
        }

        /** Sets {@code valueShape}. */
        public Data valueShape(NodeValue value) {
            return set("valueShape", value);
        }

        /** Describes the node of {@code valueShape}. */
        public Data valueShape(Function<? super cm.linked.shacl.NodeShape_.Data, ? extends cm.linked.shacl.NodeShape_.Data> describe) {
            return set("valueShape", describe.apply(cm.linked.shacl.NodeShape_.data()));
        }

        /** Clears {@code valueShape}. */
        public Data unsetValueShape() {
            return unset("valueShape");
        }

        /** Sets {@code nodeKind}. */
        public Data nodeKind(NodeValue value) {
            return set("nodeKind", value);
        }

        /** Describes the node of {@code nodeKind}. */
        public Data nodeKind(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("nodeKind", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code nodeKind}. */
        public Data unsetNodeKind() {
            return unset("nodeKind");
        }

        /** Sets {@code datatype}. */
        public Data datatype(NodeValue value) {
            return set("datatype", value);
        }

        /** Describes the node of {@code datatype}. */
        public Data datatype(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("datatype", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code datatype}. */
        public Data unsetDatatype() {
            return unset("datatype");
        }

        /** Sets {@code maxCount}. */
        public Data maxCount(Integer value) {
            return set("maxCount", value);
        }

        /** Sets {@code maxCount}. */
        public Data maxCount(long value) {
            return set("maxCount", value);
        }

        /** Sets {@code maxCount} to something computed. */
        public Data maxCount(NumberExpression value) {
            return set("maxCount", value);
        }

        /** Clears {@code maxCount}. */
        public Data unsetMaxCount() {
            return unset("maxCount");
        }

        /** Sets {@code minCount}. */
        public Data minCount(Integer value) {
            return set("minCount", value);
        }

        /** Sets {@code minCount}. */
        public Data minCount(long value) {
            return set("minCount", value);
        }

        /** Sets {@code minCount} to something computed. */
        public Data minCount(NumberExpression value) {
            return set("minCount", value);
        }

        /** Clears {@code minCount}. */
        public Data unsetMinCount() {
            return unset("minCount");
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

        /** Sets the members of the list {@code in}, in order. */
        public Data in(Object... values) {
            return set("in", values);
        }

        /** Sets the members of the list {@code in}, in order. */
        public Data in(Collection<? extends Object> values) {
            return set("in", values);
        }

        /** Clears {@code in}. */
        public Data unsetIn() {
            return unset("in");
        }

        /** Sets {@code equalsConstraint}. */
        public Data equalsConstraint(NodeValue value) {
            return set("equalsConstraint", value);
        }

        /** Describes the node of {@code equalsConstraint}. */
        public Data equalsConstraint(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("equalsConstraint", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code equalsConstraint}. */
        public Data unsetEqualsConstraint() {
            return unset("equalsConstraint");
        }

        /** Sets {@code disjoint}. */
        public Data disjoint(NodeValue value) {
            return set("disjoint", value);
        }

        /** Describes the node of {@code disjoint}. */
        public Data disjoint(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("disjoint", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code disjoint}. */
        public Data unsetDisjoint() {
            return unset("disjoint");
        }

        /** Sets {@code lessThan}. */
        public Data lessThan(NodeValue value) {
            return set("lessThan", value);
        }

        /** Describes the node of {@code lessThan}. */
        public Data lessThan(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("lessThan", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code lessThan}. */
        public Data unsetLessThan() {
            return unset("lessThan");
        }

        /** Sets {@code lessThanOrEquals}. */
        public Data lessThanOrEquals(NodeValue value) {
            return set("lessThanOrEquals", value);
        }

        /** Describes the node of {@code lessThanOrEquals}. */
        public Data lessThanOrEquals(Function<? super cm.linked.shape.Shape_.Data, ? extends cm.linked.shape.Shape_.Data> describe) {
            return set("lessThanOrEquals", describe.apply(cm.linked.shape.Shape_.data()));
        }

        /** Clears {@code lessThanOrEquals}. */
        public Data unsetLessThanOrEquals() {
            return unset("lessThanOrEquals");
        }

        /** Sets {@code hasValue}. */
        public Data hasValue(Object value) {
            return set("hasValue", value);
        }

        /** Clears {@code hasValue}. */
        public Data unsetHasValue() {
            return unset("hasValue");
        }

        /** Sets {@code defaultValue}. */
        public Data defaultValue(Object value) {
            return set("defaultValue", value);
        }

        /** Clears {@code defaultValue}. */
        public Data unsetDefaultValue() {
            return unset("defaultValue");
        }

        /** Sets {@code minInclusive}. */
        public Data minInclusive(Object value) {
            return set("minInclusive", value);
        }

        /** Clears {@code minInclusive}. */
        public Data unsetMinInclusive() {
            return unset("minInclusive");
        }

        /** Sets {@code maxInclusive}. */
        public Data maxInclusive(Object value) {
            return set("maxInclusive", value);
        }

        /** Clears {@code maxInclusive}. */
        public Data unsetMaxInclusive() {
            return unset("maxInclusive");
        }

        /** Sets {@code minExclusive}. */
        public Data minExclusive(Object value) {
            return set("minExclusive", value);
        }

        /** Clears {@code minExclusive}. */
        public Data unsetMinExclusive() {
            return unset("minExclusive");
        }

        /** Sets {@code maxExclusive}. */
        public Data maxExclusive(Object value) {
            return set("maxExclusive", value);
        }

        /** Clears {@code maxExclusive}. */
        public Data unsetMaxExclusive() {
            return unset("maxExclusive");
        }

        /** Sets {@code minLength}. */
        public Data minLength(Integer value) {
            return set("minLength", value);
        }

        /** Sets {@code minLength}. */
        public Data minLength(long value) {
            return set("minLength", value);
        }

        /** Sets {@code minLength} to something computed. */
        public Data minLength(NumberExpression value) {
            return set("minLength", value);
        }

        /** Clears {@code minLength}. */
        public Data unsetMinLength() {
            return unset("minLength");
        }

        /** Sets {@code maxLength}. */
        public Data maxLength(Integer value) {
            return set("maxLength", value);
        }

        /** Sets {@code maxLength}. */
        public Data maxLength(long value) {
            return set("maxLength", value);
        }

        /** Sets {@code maxLength} to something computed. */
        public Data maxLength(NumberExpression value) {
            return set("maxLength", value);
        }

        /** Clears {@code maxLength}. */
        public Data unsetMaxLength() {
            return unset("maxLength");
        }

        /** Sets {@code pattern}. */
        public Data pattern(String value) {
            return set("pattern", value);
        }

        /** Sets {@code pattern} to something computed. */
        public Data pattern(StringExpression value) {
            return set("pattern", value);
        }

        /** Clears {@code pattern}. */
        public Data unsetPattern() {
            return unset("pattern");
        }

        /** Sets {@code order}. */
        public Data order(Integer value) {
            return set("order", value);
        }

        /** Sets {@code order}. */
        public Data order(long value) {
            return set("order", value);
        }

        /** Sets {@code order} to something computed. */
        public Data order(NumberExpression value) {
            return set("order", value);
        }

        /** Clears {@code order}. */
        public Data unsetOrder() {
            return unset("order");
        }

        /** Sets {@code group}. */
        public Data group(NodeValue value) {
            return set("group", value);
        }

        /** Describes the node of {@code group}. */
        public Data group(Function<? super cm.linked.shacl.PropertyGroup_.Data, ? extends cm.linked.shacl.PropertyGroup_.Data> describe) {
            return set("group", describe.apply(cm.linked.shacl.PropertyGroup_.data()));
        }

        /** Clears {@code group}. */
        public Data unsetGroup() {
            return unset("group");
        }

        /** Sets {@code displayRank}. */
        public Data displayRank(Integer value) {
            return set("displayRank", value);
        }

        /** Sets {@code displayRank}. */
        public Data displayRank(long value) {
            return set("displayRank", value);
        }

        /** Sets {@code displayRank} to something computed. */
        public Data displayRank(NumberExpression value) {
            return set("displayRank", value);
        }

        /** Clears {@code displayRank}. */
        public Data unsetDisplayRank() {
            return unset("displayRank");
        }

        /** Sets {@code displayHidden}. */
        public Data displayHidden(Boolean value) {
            return set("displayHidden", value);
        }

        /** Sets {@code displayHidden} to something computed. */
        public Data displayHidden(BooleanExpression value) {
            return set("displayHidden", value);
        }

        /** Clears {@code displayHidden}. */
        public Data unsetDisplayHidden() {
            return unset("displayHidden");
        }

        /** Sets {@code contains}. */
        public Data contains(Boolean value) {
            return set("contains", value);
        }

        /** Sets {@code contains} to something computed. */
        public Data contains(BooleanExpression value) {
            return set("contains", value);
        }

        /** Clears {@code contains}. */
        public Data unsetContains() {
            return unset("contains");
        }

        /** Sets {@code qualifiedValueShape}. */
        public Data qualifiedValueShape(NodeValue value) {
            return set("qualifiedValueShape", value);
        }

        /** Describes the node of {@code qualifiedValueShape}. */
        public Data qualifiedValueShape(Function<? super cm.linked.shacl.NodeShape_.Data, ? extends cm.linked.shacl.NodeShape_.Data> describe) {
            return set("qualifiedValueShape", describe.apply(cm.linked.shacl.NodeShape_.data()));
        }

        /** Clears {@code qualifiedValueShape}. */
        public Data unsetQualifiedValueShape() {
            return unset("qualifiedValueShape");
        }

        /** Sets {@code qualifiedMaxCount}. */
        public Data qualifiedMaxCount(Integer value) {
            return set("qualifiedMaxCount", value);
        }

        /** Sets {@code qualifiedMaxCount}. */
        public Data qualifiedMaxCount(long value) {
            return set("qualifiedMaxCount", value);
        }

        /** Sets {@code qualifiedMaxCount} to something computed. */
        public Data qualifiedMaxCount(NumberExpression value) {
            return set("qualifiedMaxCount", value);
        }

        /** Clears {@code qualifiedMaxCount}. */
        public Data unsetQualifiedMaxCount() {
            return unset("qualifiedMaxCount");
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

        /** Sets {@code flags}. */
        public Data flags(String value) {
            return set("flags", value);
        }

        /** Sets {@code flags} to something computed. */
        public Data flags(StringExpression value) {
            return set("flags", value);
        }

        /** Clears {@code flags}. */
        public Data unsetFlags() {
            return unset("flags");
        }

        /** Sets {@code languageIn}. */
        public Data languageIn(NodeValue value) {
            return set("languageIn", value);
        }

        /** Describes the node of {@code languageIn}. */
        public Data languageIn(Function<? super cm.linked.shape.RdfListCell_.Data, ? extends cm.linked.shape.RdfListCell_.Data> describe) {
            return set("languageIn", describe.apply(cm.linked.shape.RdfListCell_.data()));
        }

        /** Clears {@code languageIn}. */
        public Data unsetLanguageIn() {
            return unset("languageIn");
        }

        /** Sets {@code uniqueLang}. */
        public Data uniqueLang(Boolean value) {
            return set("uniqueLang", value);
        }

        /** Sets {@code uniqueLang} to something computed. */
        public Data uniqueLang(BooleanExpression value) {
            return set("uniqueLang", value);
        }

        /** Clears {@code uniqueLang}. */
        public Data unsetUniqueLang() {
            return unset("uniqueLang");
        }

        /** Sets {@code qualifiedMinCount}. */
        public Data qualifiedMinCount(Integer value) {
            return set("qualifiedMinCount", value);
        }

        /** Sets {@code qualifiedMinCount}. */
        public Data qualifiedMinCount(long value) {
            return set("qualifiedMinCount", value);
        }

        /** Sets {@code qualifiedMinCount} to something computed. */
        public Data qualifiedMinCount(NumberExpression value) {
            return set("qualifiedMinCount", value);
        }

        /** Clears {@code qualifiedMinCount}. */
        public Data unsetQualifiedMinCount() {
            return unset("qualifiedMinCount");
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

    private record Result(Row $row) implements cm.linked.shacl.PropertyShape, RowView {

        @Override
        public String id() {
            return $row.id();
        }

        @Override
        public cm.linked.shape.Shape path() {
            return $row.get("path", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shacl.NodeShape valueShape() {
            return $row.get("valueShape", cm.linked.shacl.NodeShape.class);
        }

        @Override
        public cm.linked.shape.Shape nodeKind() {
            return $row.get("nodeKind", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shape.Shape datatype() {
            return $row.get("datatype", cm.linked.shape.Shape.class);
        }

        @Override
        public java.lang.Integer maxCount() {
            return $row.get("maxCount", java.lang.Integer.class);
        }

        @Override
        public java.lang.Integer minCount() {
            return $row.get("minCount", java.lang.Integer.class);
        }

        @Override
        public java.lang.String name() {
            return $row.get("name", java.lang.String.class);
        }

        @Override
        public java.lang.String description() {
            return $row.get("description", java.lang.String.class);
        }

        @Override
        public cm.linked.shape.Shape valueClass() {
            return $row.get("class", cm.linked.shape.Shape.class);
        }

        @Override
        public java.util.List<java.lang.Object> in() {
            return $row.getList("in", java.lang.Object.class);
        }

        @Override
        public cm.linked.shape.Shape equalsConstraint() {
            return $row.get("equalsConstraint", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shape.Shape disjoint() {
            return $row.get("disjoint", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shape.Shape lessThan() {
            return $row.get("lessThan", cm.linked.shape.Shape.class);
        }

        @Override
        public cm.linked.shape.Shape lessThanOrEquals() {
            return $row.get("lessThanOrEquals", cm.linked.shape.Shape.class);
        }

        @Override
        public java.lang.Object hasValue() {
            return $row.get("hasValue", java.lang.Object.class);
        }

        @Override
        public java.lang.Object defaultValue() {
            return $row.get("defaultValue", java.lang.Object.class);
        }

        @Override
        public java.lang.Object minInclusive() {
            return $row.get("minInclusive", java.lang.Object.class);
        }

        @Override
        public java.lang.Object maxInclusive() {
            return $row.get("maxInclusive", java.lang.Object.class);
        }

        @Override
        public java.lang.Object minExclusive() {
            return $row.get("minExclusive", java.lang.Object.class);
        }

        @Override
        public java.lang.Object maxExclusive() {
            return $row.get("maxExclusive", java.lang.Object.class);
        }

        @Override
        public java.lang.Integer minLength() {
            return $row.get("minLength", java.lang.Integer.class);
        }

        @Override
        public java.lang.Integer maxLength() {
            return $row.get("maxLength", java.lang.Integer.class);
        }

        @Override
        public java.lang.String pattern() {
            return $row.get("pattern", java.lang.String.class);
        }

        @Override
        public java.lang.Integer order() {
            return $row.get("order", java.lang.Integer.class);
        }

        @Override
        public cm.linked.shacl.PropertyGroup group() {
            return $row.get("group", cm.linked.shacl.PropertyGroup.class);
        }

        @Override
        public java.lang.Integer displayRank() {
            return $row.get("displayRank", java.lang.Integer.class);
        }

        @Override
        public java.lang.Boolean displayHidden() {
            return $row.get("displayHidden", java.lang.Boolean.class);
        }

        @Override
        public java.lang.Boolean contains() {
            return $row.get("contains", java.lang.Boolean.class);
        }

        @Override
        public cm.linked.shacl.NodeShape qualifiedValueShape() {
            return $row.get("qualifiedValueShape", cm.linked.shacl.NodeShape.class);
        }

        @Override
        public java.lang.Integer qualifiedMaxCount() {
            return $row.get("qualifiedMaxCount", java.lang.Integer.class);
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
        public java.lang.String flags() {
            return $row.get("flags", java.lang.String.class);
        }

        @Override
        public cm.linked.shape.RdfListCell languageIn() {
            return $row.get("languageIn", cm.linked.shape.RdfListCell.class);
        }

        @Override
        public java.lang.Boolean uniqueLang() {
            return $row.get("uniqueLang", java.lang.Boolean.class);
        }

        @Override
        public java.lang.Integer qualifiedMinCount() {
            return $row.get("qualifiedMinCount", java.lang.Integer.class);
        }

        @Override
        public java.util.Set<cm.linked.shacl.PropertyShape> properties() {
            return $row.getSet("properties", cm.linked.shacl.PropertyShape.class);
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
