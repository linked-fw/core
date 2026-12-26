package cm.linked.query;

import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.shape.Shape_;
import cm.linked.wire.DebugText;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.Filter;
import cm.linked.wire.SelectModel.SubSelect;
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

    /** The name of the end of the path, or {@code null}. */
    private final String shared;

    /** How far the path went when it was named. */
    private final int sharedAt;

    private Route(
            PropertyPath path, ShapeDefinition shape, Filter filter, Context context, String shared, int sharedAt) {
        this.path = path;
        this.shape = shape;
        this.filter = filter;
        this.context = context;
        this.shared = shared;
        this.sharedAt = sharedAt;
    }

    private Route(PropertyPath path, ShapeDefinition shape, Filter filter, Context context) {
        this(path, shape, filter, context, null, 0);
    }

    /** The start of a path: a node of this shape. */
    static Route start(ShapeDefinition shape) {
        return new Route(PropertyPath.start(), shape, null, null);
    }

    /** The start of a path: this node of this shape. */
    static Route start(PropertyPath node, ShapeDefinition shape) {
        return new Route(node, shape, null, null);
    }

    /** Every node of a shape, as a set that no relation leads to. */
    static Route match(ShapeDefinition shape) {
        return start(PropertyPath.SELF.then(PropertyDefinition.match(shape)), shape);
    }

    /** The start of a path from a node that is known by a name. */
    static Route context(Context context, ShapeDefinition shape) {
        return new Route(PropertyPath.SELF, shape, null, context);
    }

    /** One property further. */
    Route then(PropertyDefinition property) {
        ShapeDefinition reached =
                property.list() || property.valueShape() == null ? Shape_.SHAPE.definition() : property.valueShape();
        return new Route(path.then(property), reached, filter, context, shared, sharedAt);
    }

    Route then(String label) {
        return then(shape.property(label));
    }

    /** The same place, with the nodes there read as another shape. */
    Route as(ShapeDefinition other) {
        return new Route(path, other, filter, context, shared, sharedAt);
    }

    /**
     * The same place, for the values that meet a condition.
     *
     * @param member the member or value the condition is about, where its paths start
     * @param scope the shape the condition is written for, or {@code null} for that of the select it stands in
     */
    Route filtered(Term condition, PropertyPath member, ShapeDefinition scope) {
        if (filter != null) {
            throw new IllegalArgumentException(
                    "A path takes one filter. Use some, every or none inside it, or filter in a select on the relation.");
        }
        return new Route(
                path, shape, new Filter(condition, path.length() - 1, scope, member, shape), context, shared, sharedAt);
    }

    /** The same place, for the literals that meet a condition. */
    <E> Route filteredValue(Function<Term, E> expression, Function<E, ? extends Condition> condition) {
        PropertyPath value = PropertyPath.start();
        Term term = Terms.condition(condition, expression.apply(new Term.Path(value)));
        return filtered(term, value, null);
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
                filter.condition(),
                filter.segment(),
                declared == null ? Shape_.SHAPE.definition() : declared,
                filter.member(),
                filter.read());
    }

    /** The place as something to compare or compute with. */
    Term term() {
        checkUnfiltered();
        if (context == null) {
            return new Term.Path(path);
        }
        if (path.length() > 1) {
            throw new IllegalArgumentException("'" + path.labels() + "' of the context \"" + context.name()
                    + "\" is more than one step away, and a query can read a context's own properties only. Use a context "
                    + "of its own for the node in between.");
        }
        return context.term(path.last());
    }

    /** The same place, with a name for the node or value there: paths with one name end at the same. */
    Route sharedAs(String name) {
        Checks.given(name, "The shared name");
        if (name.isEmpty()) {
            throw new IllegalArgumentException("The shared name must not be empty.");
        } else if (path.length() == 0 || context != null) {
            throw new IllegalArgumentException("sharedAs(\"" + name + "\") names where a path of the select ends. "
                    + (context != null ? "A context is no part of what is selected." : "The node itself has no path."));
        }
        return new Route(path, shape, filter, context, DebugText.fixed(name, "The shared name"), path.length());
    }

    /** The same place, with the name that another path has. */
    Route sharedWith(Selection.Item other) {
        Route named = SortKeys.route(Checks.given(other, "The other path"));
        if (named == null || named.shared == null || named.sharedAt != named.path.length()) {
            throw new IllegalArgumentException("sharedWith takes a path that has a name: "
                    + "var hobby = p.bestFriend().hobby.sharedAs(\"hobby\"), and then p.hobby.sharedWith(hobby).");
        }
        return sharedAs(named.shared);
    }

    /** The place as a field of a select. */
    Field field() {
        if (context == null || path.last() == null) {
            return field(false, null);
        }
        return Field.computed(term());
    }

    /**
     * The place as a field of a select.
     *
     * @param count whether the number of values is asked for
     * @param selection what is read of each node, or {@code null}
     */
    Field field(boolean count, SubSelect selection) {
        PropertyPath selected = selectable();
        if (shared != null && (count || sharedAt < path.length())) {
            throw new IllegalArgumentException("'" + path.first(sharedAt).labels() + "' is shared as \"" + shared
                    + "\", and this field goes on from it. Select the named path itself, with a select for the fields "
                    + "of its nodes: p.friends().sharedAs(\"mate\").select(f -> f.name).");
        }
        return new Field(selected, null, count, null, shared, filter, selection);
    }

    /** Refuses a filter where the JSON has no place for one. */
    void checkUnfiltered() {
        if (filter != null) {
            throw unusable("here");
        }
    }

    /** Refuses a filter on an earlier step, where only one on the last has a place. */
    void checkFilteredLast(String what) {
        if (filter != null && filter.segment() < path.length() - 1) {
            throw unusable("before " + what + " of a relation further on");
        }
    }

    private IllegalArgumentException unusable(String where) {
        return new IllegalArgumentException("The filter on '"
                + String.join(
                        ".",
                        path.segments().subList(0, filter.segment() + 1).stream()
                                .map(PropertyDefinition::label)
                                .toList())
                + "' has no place " + where
                + ": what is selected or sorted by keeps one, and so do some, every, none and eq after it. "
                + "Put it in the condition: some(x -> filter.and(condition)).");
    }

    /** Refuses a condition on the members of a set of a context, which has no form. */
    void checkSubject() {
        if (context != null) {
            throw new IllegalArgumentException("'" + path.labels() + "' of the context \"" + context.name()
                    + "\" is a set, and the JSON has no form for a condition on its members. Ask that in a query for "
                    + "that node.");
        }
    }

    /** The place as something to select or sort by. */
    PropertyPath selectable() {
        if (context != null) {
            throw new IllegalArgumentException("A property of the context \"" + context.name()
                    + "\" is a value to compare with, or to select when it has one value at most. It cannot be sorted "
                    + "by, counted, or lead to a select or to minus.");
        }
        return path;
    }
}
