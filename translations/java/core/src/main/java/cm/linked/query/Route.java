package cm.linked.query;

import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.Shape_;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel.Filter;
import cm.linked.wire.Term;
import java.util.List;
import java.util.function.Function;

/**
 * Where a path stands: how it got there and the shape of the nodes it leads to. Generated models pass these on; there
 * is no use for them in queries.
 */
public final class Route {

    final PropertyPath path;
    final ShapeDefinition shape;
    final Filter filter;
    final Context context;

    private Route(PropertyPath path, ShapeDefinition shape, Filter filter, Context context) {
        this.path = path;
        this.shape = shape;
        this.filter = filter;
        this.context = context;
    }

    /** The start of a path: a node of this shape. */
    static Route start(ShapeDefinition shape) {
        return new Route(PropertyPath.start(), shape, null, null);
    }

    /** The start of a path from a node that is known by a name. */
    static Route context(Context context, ShapeDefinition shape) {
        return new Route(PropertyPath.SELF, shape, null, context);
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
        return new Route(path, shape, new Filter(condition, path.length() - 1, scope), context);
    }

    /** The same place, for the literals that meet a condition. */
    <E> Route filteredValue(Function<Term, E> expression, Function<E, ? extends Condition> condition) {
        PropertyPath value = PropertyPath.start();
        Term term = Terms.condition(condition, expression.apply(new Term.Path(value)));
        return filtered(Scopes.forMember(term, value, true), null);
    }

    /** The shape a relation says its values have: the value shape, or that of its class; {@code null} without either. */
    static ShapeDefinition declaredShape(PropertyDefinition relation) {
        if (relation.label().equals("$type")) {
            return Shape_.SHAPE.definition();
        }
        if (relation.valueShape() != null || relation.valueClass() == null) {
            return relation.valueShape();
        }
        ShapeCatalog catalog = relation.declaringShape().catalog();
        List<ShapeDefinition> shapes = catalog == null
                ? ShapeRegistry.global().shapesForClass(relation.valueClass())
                : catalog.shapesForClass(relation.valueClass());
        return shapes.stream().findFirst().orElse(null);
    }

    /** The filter, for a key to sort by. */
    Filter sortFilter() {
        if (filter == null || filter.scope() != null) {
            return filter;
        }
        ShapeDefinition declared = declaredShape(path.segments().get(filter.segment()));
        return new Filter(
                filter.condition(), filter.segment(), declared == null ? Shape_.SHAPE.definition() : declared);
    }

    /** The place as something to compare or compute with. */
    Term term() {
        checkUnfiltered();
        if (context == null) {
            return new Term.Path(path);
        }
        if (path.last() == null) {
            return new Term.Context(context.name(), null);
        }
        if (context.value().isEmpty()) {
            throw new IllegalStateException(
                    "'" + path.labels() + "' of the context \"" + context.name()
                            + "\" can only be read when the context has a value here: use withValue(…), with a node or a lookup.");
        }
        return new Term.Context(context.name(), path.last().label());
    }

    /** Only what is selected or sorted by keeps a filter in the JSON. */
    void checkUnfiltered() {
        if (filter != null) {
            throw new IllegalArgumentException(
                    "The filter on '" + path.labels() + "' would be lost: only a path that is "
                            + "selected or sorted by keeps one. Put it in the condition: some(x -> filter.and(condition)).");
        }
    }

    /** Refuses a set of a context: for its size, extremes and members the core writes the path without the context. */
    void checkSubject() {
        if (context != null) {
            throw new IllegalArgumentException("'" + path.labels() + "' of the context \"" + context.name()
                    + "\" is a set, and the JSON has no form for its size, its min or max, or a condition on its "
                    + "members: the context would be lost. Read it in a query for that node.");
        }
    }

    /** The place as something to select or sort by. */
    PropertyPath selectable() {
        if (context != null) {
            throw new IllegalArgumentException("A property of the context \"" + context.name()
                    + "\" is a value to compare with; it cannot be selected, sorted by or taken away.");
        }
        return path;
    }
}
