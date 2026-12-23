package cm.linked.query;

import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.Shape_;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel.Filter;
import cm.linked.wire.Term;

/**
 * Where a path stands: how it got there and the shape of the nodes it leads to. Generated models pass these on; there
 * is no use for them in queries.
 */
public final class Route {

    final PropertyPath path;
    final ShapeDefinition shape;
    final Filter filter;
    final String context;

    private Route(PropertyPath path, ShapeDefinition shape, Filter filter, String context) {
        this.path = path;
        this.shape = shape;
        this.filter = filter;
        this.context = context;
    }

    /** The start of a path: a node of this shape. */
    static Route start(ShapeDefinition shape) {
        return new Route(PropertyPath.SELF, shape, null, null);
    }

    /** The start of a path from a node that is known by a name. */
    static Route context(String name, ShapeDefinition shape) {
        return new Route(PropertyPath.SELF, shape, null, name);
    }

    /** One property further. */
    Route then(PropertyDefinition property) {
        ShapeDefinition reached =
                property.list() || property.valueShape() == null ? Shape_.SHAPE.definition() : property.valueShape();
        return new Route(path.then(property), reached, filter, context);
    }

    Route then(String label) {
        return then(shape.property(label));
    }

    /** The same place, with the nodes there read as another shape. */
    Route as(ShapeDefinition other) {
        return new Route(path, other, filter, context);
    }

    /**
     * The same place, for the values that meet a condition.
     *
     * @param scope the shape the condition is written for, or {@code null} for that of the select it stands in
     */
    Route filtered(Term condition, ShapeDefinition scope) {
        if (filter != null) {
            throw new IllegalArgumentException(
                    "A path takes one filter. Use any, all or none inside it, or filter in a select on the relation.");
        }
        return new Route(path, shape, new Filter(condition, path.segments().size() - 1, scope), context);
    }

    /**
     * The shape the members at this place have by themselves: the value shape, the shape of the class the relation
     * names, or the root.
     */
    ShapeDefinition naturalShape() {
        return naturalShape(path.last());
    }

    private static ShapeDefinition naturalShape(PropertyDefinition last) {
        if (last != null && last.valueShape() != null) {
            return last.valueShape();
        }
        if (last != null && last.valueClass() != null) {
            ShapeDefinition ofClass =
                    ShapeRegistry.findByTargetClass(last.valueClass()).orElse(null);
            if (ofClass != null) {
                return ofClass;
            }
        }
        return Shape_.SHAPE.definition();
    }

    /** The filter, for a key to sort by. */
    Filter sortFilter() {
        if (filter == null || filter.scope() != null) {
            return filter;
        }
        ShapeDefinition scope = naturalShape(path.segments().get(filter.segment()));
        return new Filter(filter.condition(), filter.segment(), scope);
    }

    /** The place as something to compare or compute with. */
    Term term() {
        checkUnfiltered();
        if (context == null) {
            return new Term.Path(path);
        }
        return new Term.Context(
                context, path.last() == null ? null : path.last().label());
    }

    /** Only what is selected or sorted by keeps a filter in the JSON. */
    void checkUnfiltered() {
        if (filter != null) {
            throw new IllegalArgumentException(
                    "The filter on '" + path.labels() + "' would be lost: only a path that is "
                            + "selected or sorted by keeps one. Put it in the condition: any(x -> filter.and(condition)).");
        }
    }

    /** The place as something to select or sort by. */
    PropertyPath selectable() {
        if (context != null) {
            throw new IllegalArgumentException("A property of the context \"" + context
                    + "\" is a value to compare with; it cannot be selected, sorted by or taken away.");
        }
        return path;
    }
}
