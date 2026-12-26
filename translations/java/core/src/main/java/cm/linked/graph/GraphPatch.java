package cm.linked.graph;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/** Triples to insert in a graph, to delete from it, or both, in the order they were named. */
public final class GraphPatch {

    /** What to do with triples. */
    public enum Action {
        /** Insert them. */
        INSERT,
        /** Delete them. */
        DELETE
    }

    /**
     * One part of a patch.
     *
     * @param action what to do
     * @param content the triples
     */
    public record Part(Action action, GraphContent content) {
        /** Checks that there are triples. */
        public Part {
            Objects.requireNonNull(content, "content");
        }
    }

    private final List<Part> parts;

    private GraphPatch(List<Part> parts) {
        this.parts = List.copyOf(parts);
    }

    /** Triples to insert. */
    public static GraphPatch insert(GraphContent content) {
        return new GraphPatch(List.of(new Part(Action.INSERT, content)));
    }

    /** Triples to delete. */
    public static GraphPatch delete(GraphContent content) {
        return new GraphPatch(List.of(new Part(Action.DELETE, content)));
    }

    /** The same patch, which also deletes. */
    public GraphPatch andDelete(GraphContent content) {
        return and(new Part(Action.DELETE, content));
    }

    /** The same patch, which also inserts. */
    public GraphPatch andInsert(GraphContent content) {
        return and(new Part(Action.INSERT, content));
    }

    /** What the patch does, at most one part for each action. */
    public List<Part> parts() {
        return parts;
    }

    private GraphPatch and(Part part) {
        if (parts.stream().anyMatch(present -> present.action() == part.action())) {
            throw new IllegalStateException("A patch has one text of triples to "
                    + part.action().name().toLowerCase(java.util.Locale.ROOT) + "; put them all in that.");
        }
        List<Part> longer = new ArrayList<>(parts);
        longer.add(part);
        return new GraphPatch(longer);
    }
}
