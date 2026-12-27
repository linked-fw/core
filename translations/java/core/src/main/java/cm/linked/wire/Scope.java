package cm.linked.wire;

import cm.linked.shape.ShapeDefinition;

/**
 * Where paths are written: the node that a callback was about, and the ones around it. A path of the present node is its
 * labels; one of a node around it has {@code ^} in front for each scope that is left.
 *
 * @param node the node, where its paths start
 * @param shape the shape it is read as, or {@code null}
 * @param outer the scope around, or {@code null} for the node of the query
 */
record Scope(PropertyPath node, ShapeDefinition shape, Scope outer) {

    /** The path, as it is written here. */
    String labels(PropertyPath path) {
        if (path.root() == PropertyPath.SELF) {
            return path.labelsFrom(shape);
        }
        StringBuilder steps = new StringBuilder();
        for (Scope scope = this; scope != null; scope = scope.outer) {
            if (path.root() == scope.node) {
                return steps.append(path.length() == 0 && steps.length() > 0 ? "" : path.labelsFrom(scope.shape))
                        .toString()
                        .replaceFirst("\\.$", "");
            }
            steps.append("^.");
        }
        throw new IllegalArgumentException((path.length() == 0 ? "A node" : "'" + path.labels() + "'")
                + " of another query is used, or of a callback that has returned. Use what the callback gets, and the "
                + "nodes of the callbacks around it.");
    }

    /** The scope of a node that a path from here leads to. */
    Scope inner(PropertyPath member, ShapeDefinition read) {
        return new Scope(member, read, this);
    }
}
