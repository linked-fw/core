package cm.linked.query;

import cm.linked.graph.GraphContent;
import cm.linked.graph.GraphPatch;
import java.util.function.Function;

/**
 * The queries on graphs whose record has a certain shape. Generated models of such shapes offer them as static methods.
 *
 * @param <D> the generated description of a record
 */
public final class GraphType<D extends NodeData<D>> {

    static final String REPLACE = "graph_replace";
    private static final String PATCH = "graph_patch";

    private final ShapeType<?, ?, D> shape;

    /** For generated models. */
    public GraphType(ShapeType<?, ?, D> shape) {
        this.shape = shape;
    }

    /** Creates an empty graph. */
    public GraphCreate create(String graph) {
        return create(graph, record -> record);
    }

    /** Creates a graph with a record. */
    public GraphCreate create(String graph, Function<? super D, ? extends D> record) {
        return new GraphCreate(on("graph_create", graph).withRecord(record.apply(shape.data())));
    }

    /** Changes the record of a graph. */
    public GraphUpdate update(String graph, Function<? super D, ? extends D> record) {
        return new GraphUpdate(on(PATCH, graph).withRecord(record.apply(shape.data())));
    }

    /** Replaces everything in a graph. */
    public GraphQuery replaceContent(String graph, GraphContent content) {
        return new GraphQuery(on(REPLACE, graph).withContent(REPLACE, content));
    }

    /** Inserts and deletes triples in a graph. */
    public GraphQuery patchContent(String graph, GraphPatch patch) {
        return new GraphQuery(on(PATCH, graph).withPatch(patch));
    }

    /** Drops a graph with its record. */
    public GraphQuery delete(String graph) {
        return new GraphQuery(on("graph_drop", graph));
    }

    /** Reads the triples of a graph. */
    public Triples readContent(String graph) {
        return Triples.ofGraph(graph, recordClass());
    }

    private GraphModel on(String kind, String graph) {
        return GraphModel.of(kind, graph, recordClass());
    }

    private String recordClass() {
        return shape.definition().targetClass();
    }
}
