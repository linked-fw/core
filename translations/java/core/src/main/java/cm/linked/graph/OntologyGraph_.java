// Generated from cm.linked.graph.OntologyGraph by linked-processor. Do not edit.
package cm.linked.graph;

import cm.linked.query.BooleanExpression;
import cm.linked.query.BooleanPath;
import cm.linked.query.BooleanSetPath;
import cm.linked.query.CheckReturnValue;
import cm.linked.query.Condition;
import cm.linked.query.DateTimeExpression;
import cm.linked.query.DateTimePath;
import cm.linked.query.DateTimeSetPath;
import cm.linked.query.FieldSet;
import cm.linked.query.GraphCreate;
import cm.linked.query.GraphQuery;
import cm.linked.query.GraphType;
import cm.linked.query.GraphUpdate;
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
import cm.linked.query.Triples;
import cm.linked.shape.ModelOf;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeProvider;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.function.Function;

/** Queries on nodes with the shape {@link cm.linked.graph.OntologyGraph}. */
@ModelOf("cm.linked.graph.OntologyGraph")
@CheckReturnValue
public final class OntologyGraph_ {

    /** The shape as a value, for casts and for code that works with any shape. */
    public static final ShapeType<cm.linked.graph.OntologyGraph, Node, NodeSet, Data> SHAPE =
            new ShapeType<>(define(), cm.linked.graph.OntologyGraph.class, Node::new, NodeSet::new, Data::new);

    private static final GraphType<Data> GRAPH = new GraphType<>(SHAPE);

    private static ShapeDefinition define() {
        return ShapeDefinition.builder(new PackageInfo("@_linked/core"), "OntologyGraph")
                .result(Result::new)
                .parent(cm.linked.graph.NamedGraph_.SHAPE.definition())
                .targetClass("https://linked.cm/ont/core/OntologyGraph")
                .description("The registry record of a package's ontology graph. (graph registry, ontology graph)")
                .declaredBy("cm.linked.graph.OntologyGraph")
                .property(PropertyDefinition.literal("package")
                        .path("https://linked.cm/ont/core/package")
                        .single()
                        .datatype("http://www.w3.org/2001/XMLSchema#string"))
                .property(PropertyDefinition.literal("version")
                        .path("https://linked.cm/ont/core/version")
                        .single()
                        .datatype("http://www.w3.org/2001/XMLSchema#string"))
                .property(PropertyDefinition.literal("packageHashes")
                        .path("https://linked.cm/ont/core/packageHash")
                        .datatype("http://www.w3.org/2001/XMLSchema#string"))
                .build();
    }

    private OntologyGraph_() {}

    /** Starts a query with nothing selected. */
    public static Select<cm.linked.graph.OntologyGraph, Node> select() {
        return SHAPE.select();
    }

    /** Selects one property, or several with {@code fields(…)}. */
    public static Select<cm.linked.graph.OntologyGraph, Node> select(Function<? super Node, ? extends Selection> selection) {
        return SHAPE.select(selection);
    }

    /** Selects the fields of a set. */
    public static Select<cm.linked.graph.OntologyGraph, Node> select(FieldSet fields) {
        return SHAPE.select(fields);
    }

    /** Selects every property. */
    public static Select<cm.linked.graph.OntologyGraph, Node> selectAll() {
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

    /** Creates an empty graph. */
    public static GraphCreate create(String graph) {
        return GRAPH.create(graph);
    }

    /** Creates a graph with a record. */
    public static GraphCreate create(String graph, Function<? super Data, ? extends Data> describe) {
        return GRAPH.create(graph, describe);
    }

    /** Changes the record of a graph. */
    public static GraphUpdate update(String graph, Function<? super Data, ? extends Data> describe) {
        return GRAPH.update(graph, describe);
    }

    /** Replaces everything in a graph. */
    public static GraphQuery replaceContent(String graph, GraphContent content) {
        return GRAPH.replaceContent(graph, content);
    }

    /** Inserts and deletes triples in a graph. */
    public static GraphQuery patchContent(String graph, GraphPatch patch) {
        return GRAPH.patchContent(graph, patch);
    }

    /** Drops a graph with its record. */
    public static GraphQuery delete(String graph) {
        return GRAPH.delete(graph);
    }

    /** Reads the triples of a graph. */
    public static Triples readContent(String graph) {
        return GRAPH.readContent(graph);
    }

    /** One node, with its properties. */
    public static final class Node extends NodePath<Node> {

        /** The name of the package. */
        public final StringPath packageName;

        /** The version of the package. */
        public final StringPath version;

        /** The hashes of the package's files. */
        public final StringSetPath packageHashes;

        /** The hash of its content. */
        public final StringPath contentHash;

        /** Whether the classes in it count as classes everywhere. */
        public final BooleanPath feedsHierarchy;

        /** When it last changed. */
        public final DateTimePath<Instant> modified;

        /** Where its content comes from. */
        public final StringSetPath sources;

        /** The label of the node. */
        public final StringPath label;

        /** For generated models. */
        public Node(Route place) {
            super(place);
            this.packageName = string("package");
            this.version = string("version");
            this.packageHashes = strings("packageHashes");
            this.contentHash = string("contentHash");
            this.feedsHierarchy = bool("feedsHierarchy");
            this.modified = dateTime("modified");
            this.sources = strings("sources");
            this.label = string("label");
        }

        /** The graph itself: its name is an IRI. */
        public cm.linked.shape.Shape_.Node name() {
            return new cm.linked.shape.Shape_.Node(to("name"));
        }

        /** Who it is attributed to. */
        public cm.linked.shape.Shape_.Node attributedTo() {
            return new cm.linked.shape.Shape_.Node(to("attributedTo"));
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

        /** The name of the package. */
        public final StringSetPath packageName;

        /** The version of the package. */
        public final StringSetPath version;

        /** The hashes of the package's files. */
        public final StringSetPath packageHashes;

        /** The hash of its content. */
        public final StringSetPath contentHash;

        /** Whether the classes in it count as classes everywhere. */
        public final BooleanSetPath feedsHierarchy;

        /** When it last changed. */
        public final DateTimeSetPath<Instant> modified;

        /** Where its content comes from. */
        public final StringSetPath sources;

        /** The label of the node. */
        public final StringSetPath label;

        /** For generated models. */
        public NodeSet(Route place) {
            super(place);
            this.packageName = strings("package");
            this.version = strings("version");
            this.packageHashes = strings("packageHashes");
            this.contentHash = strings("contentHash");
            this.feedsHierarchy = bools("feedsHierarchy");
            this.modified = dateTimes("modified");
            this.sources = strings("sources");
            this.label = strings("label");
        }

        /** The graph itself: its name is an IRI. */
        public cm.linked.shape.Shape_.NodeSet name() {
            return new cm.linked.shape.Shape_.NodeSet(to("name"));
        }

        /** Who it is attributed to. */
        public cm.linked.shape.Shape_.NodeSet attributedTo() {
            return new cm.linked.shape.Shape_.NodeSet(to("attributedTo"));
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

        /** Sets {@code package}. */
        public Data packageName(String value) {
            return set("package", value);
        }

        /** Sets {@code package} to something computed. */
        public Data packageName(StringExpression value) {
            return set("package", value);
        }

        /** Clears {@code package}. */
        public Data unsetPackageName() {
            return unset("package");
        }

        /** Sets {@code version}. */
        public Data version(String value) {
            return set("version", value);
        }

        /** Sets {@code version} to something computed. */
        public Data version(StringExpression value) {
            return set("version", value);
        }

        /** Clears {@code version}. */
        public Data unsetVersion() {
            return unset("version");
        }

        /** Sets all values of {@code packageHashes}. */
        public Data packageHashes(String... values) {
            return set("packageHashes", values);
        }

        /** Sets all values of {@code packageHashes}. */
        public Data packageHashes(Collection<? extends String> values) {
            return set("packageHashes", values);
        }

        /** Sets {@code packageHashes} to something computed. */
        public Data packageHashes(StringExpression value) {
            return set("packageHashes", value);
        }

        /** Clears {@code packageHashes}. */
        public Data unsetPackageHashes() {
            return unset("packageHashes");
        }

        /** Sets {@code name}. */
        public Data name(NodeValue value) {
            return set("name", value);
        }

        /** Clears {@code name}. */
        public Data unsetName() {
            return unset("name");
        }

        /** Sets {@code contentHash}. */
        public Data contentHash(String value) {
            return set("contentHash", value);
        }

        /** Sets {@code contentHash} to something computed. */
        public Data contentHash(StringExpression value) {
            return set("contentHash", value);
        }

        /** Clears {@code contentHash}. */
        public Data unsetContentHash() {
            return unset("contentHash");
        }

        /** Sets {@code feedsHierarchy}. */
        public Data feedsHierarchy(Boolean value) {
            return set("feedsHierarchy", value);
        }

        /** Sets {@code feedsHierarchy} to something computed. */
        public Data feedsHierarchy(BooleanExpression value) {
            return set("feedsHierarchy", value);
        }

        /** Clears {@code feedsHierarchy}. */
        public Data unsetFeedsHierarchy() {
            return unset("feedsHierarchy");
        }

        /** Sets {@code modified}. */
        public Data modified(Instant value) {
            return set("modified", value);
        }

        /** Sets {@code modified} to something computed. */
        public Data modified(DateTimeExpression<?> value) {
            return set("modified", value);
        }

        /** Clears {@code modified}. */
        public Data unsetModified() {
            return unset("modified");
        }

        /** Sets all values of {@code sources}. */
        public Data sources(String... values) {
            return set("sources", values);
        }

        /** Sets all values of {@code sources}. */
        public Data sources(Collection<? extends String> values) {
            return set("sources", values);
        }

        /** Sets {@code sources} to something computed. */
        public Data sources(StringExpression value) {
            return set("sources", value);
        }

        /** Clears {@code sources}. */
        public Data unsetSources() {
            return unset("sources");
        }

        /** Sets {@code attributedTo}. */
        public Data attributedTo(NodeValue value) {
            return set("attributedTo", value);
        }

        /** Clears {@code attributedTo}. */
        public Data unsetAttributedTo() {
            return unset("attributedTo");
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

    private record Result(Row $row) implements cm.linked.graph.OntologyGraph, RowView {

        @Override
        public String id() {
            return $row.id();
        }

        @Override
        public java.lang.String packageName() {
            return $row.get("package", java.lang.String.class);
        }

        @Override
        public java.lang.String version() {
            return $row.get("version", java.lang.String.class);
        }

        @Override
        public java.util.Set<java.lang.String> packageHashes() {
            return $row.getSet("packageHashes", java.lang.String.class);
        }

        @Override
        public cm.linked.shape.Shape name() {
            return $row.get("name", cm.linked.shape.Shape.class);
        }

        @Override
        public java.lang.String contentHash() {
            return $row.get("contentHash", java.lang.String.class);
        }

        @Override
        public boolean feedsHierarchy() {
            return $row.get("feedsHierarchy", boolean.class);
        }

        @Override
        public java.time.Instant modified() {
            return $row.get("modified", java.time.Instant.class);
        }

        @Override
        public java.util.Set<java.lang.String> sources() {
            return $row.getSet("sources", java.lang.String.class);
        }

        @Override
        public cm.linked.shape.Shape attributedTo() {
            return $row.get("attributedTo", cm.linked.shape.Shape.class);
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
