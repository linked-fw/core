package cm.linked.query;

import cm.linked.shape.Shape_;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.time.temporal.Temporal;
import java.util.Collection;
import java.util.function.Function;
import java.util.stream.Stream;

/**
 * One node: the subject of a query, a member of a set, or what a relation with one value leads to. Generated models
 * add its properties: literals as fields, relations as methods.
 *
 * @param <N> the generated model itself
 */
public abstract class NodePath<N extends NodePath<N>> extends Selection.Item implements NodeOperand {

    final Route route;

    /** For generated models. */
    protected NodePath(Route route) {
        this.route = route;
    }

    /** Whether this is the given node. */
    public final BooleanExpression eq(NodeReference node) {
        return new BooleanExpression(new Term.Binary("=", route.term(), Terms.of(node)));
    }

    /** Whether this is one of these nodes: references, or paths such as {@code p.firstPet()}. */
    public final BooleanExpression in(NodeOperand... nodes) {
        return in(Checks.each("The nodes", nodes));
    }

    /** Whether this is one of these nodes: references, or paths such as {@code p.firstPet()}. */
    public final BooleanExpression in(Collection<? extends NodeOperand> nodes) {
        return new BooleanExpression(new Term.In(
                false,
                route.term(),
                Checks.ordered(nodes).stream().map(Terms::of).toList()));
    }

    /** Whether this is none of these nodes: references, or paths such as {@code p.firstPet()}. */
    public final BooleanExpression notIn(NodeOperand... nodes) {
        return notIn(Checks.each("The nodes", nodes));
    }

    /** Whether this is none of these nodes: references, or paths such as {@code p.firstPet()}. */
    public final BooleanExpression notIn(Collection<? extends NodeOperand> nodes) {
        return new BooleanExpression(new Term.In(
                true,
                route.term(),
                Checks.ordered(nodes).stream().map(Terms::of).toList()));
    }

    /**
     * This as a value of any type, for a property that holds literals as well as nodes: {@code a.sources().any(s ->
     * s.asValue().eq("Interview"))}.
     */
    public final AnyExpression asValue() {
        return new AnyExpression(route.term());
    }

    /** Whether there is such a node. */
    public final BooleanExpression isNotNull() {
        return new BooleanExpression(call("BOUND"));
    }

    /** Whether there is no such node. */
    public final BooleanExpression isNull() {
        return new BooleanExpression(new Term.Not(call("BOUND")));
    }

    /** The IRI of the node as a string. */
    public final StringExpression str() {
        return new StringExpression(call("STR"));
    }

    /** Whether the node has an IRI. */
    public final BooleanExpression isIri() {
        return new BooleanExpression(call("isIRI"));
    }

    /** Whether the node is a blank node, one without an IRI. */
    public final BooleanExpression isBlank() {
        return new BooleanExpression(call("isBlank"));
    }

    /** The number of different nodes among all results, or in each group. */
    public final NumberExpression countDistinct() {
        return new NumberExpression(new Term.Aggregate("count", route.term()));
    }

    /** The classes of the node, whatever its shape says about them. */
    public final Shape_.NodeSet rdfType() {
        return new Shape_.NodeSet(route.then("$type"));
    }

    /** The node read as another shape, to reach the properties of that shape. */
    public final <T extends NodePath<T>> T as(ShapeType<T, ?, ?> shape) {
        return shape.node(route.as(shape.definition()));
    }

    /** What to read of the node: {@code p.bestFriend().select(f -> fields(f.name, f.hobby))}. */
    public final SubSelect<N> select(Function<? super N, ? extends Selection> selection) {
        return new SubSelect<>(
                route,
                this::self,
                Fields.nested(Checks.<N, Selection>call(selection, self(Route.start(route.shape)), "The selection")));
    }

    /** Several things to read of the node: {@code p.bestFriend().select(f -> f.name, f -> f.hobby)}. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    public final SubSelect<N> select(
            Function<? super N, ? extends Selection> first,
            Function<? super N, ? extends Selection> second,
            Function<? super N, ? extends Selection>... more) {
        return select(Fields.each(first, second, more));
    }

    /** Every property of the node's shape. */
    public final SubSelect<N> selectAll() {
        return new SubSelect<>(route, this::self, FieldSet.labels(route.shape));
    }

    /** What a component needs of the node: the selection of a query, or a {@link FieldSet}. */
    public final Selection.Item preload(Fragment component) {
        return SubSelect.preload(route, component);
    }

    @Override
    final Field toField() {
        return new Field(route.selectable(), null, false, null, route.filter, null);
    }

    /** The same model at another place. */
    protected abstract N self(Route place);

    /** A property with one string. */
    protected StringPath string(String label) {
        return new StringPath(route.then(label));
    }

    /** A property with one number. */
    protected NumberPath number(String label) {
        return new NumberPath(route.then(label));
    }

    /** A property with one boolean. */
    protected BooleanPath bool(String label) {
        return new BooleanPath(route.then(label));
    }

    /** A property with one date. */
    protected <T extends Temporal> DateTimePath<T> dateTime(String label) {
        return new DateTimePath<>(route.then(label));
    }

    /** A property with strings. */
    protected StringSetPath strings(String label) {
        return new StringSetPath(route.then(label));
    }

    /** A property with numbers. */
    protected NumberSetPath numbers(String label) {
        return new NumberSetPath(route.then(label));
    }

    /** A property with booleans. */
    protected BooleanSetPath bools(String label) {
        return new BooleanSetPath(route.then(label));
    }

    /** A property with dates. */
    protected <T extends Temporal> DateTimeSetPath<T> dateTimes(String label) {
        return new DateTimeSetPath<>(route.then(label));
    }

    /** A property with one literal of any type. */
    protected AnyPath value(String label) {
        return new AnyPath(route.then(label));
    }

    /** A property with literals of any type. */
    protected AnySetPath values(String label) {
        return new AnySetPath(route.then(label));
    }

    /** A property with an ordered list. */
    protected ListPath list(String label) {
        return new ListPath(route.then(label));
    }

    /** The place a relation leads to. */
    protected final Route to(String label) {
        return route.then(label);
    }

    private Term call(String name) {
        return new Term.Call(name, Stream.of(route.term()).toList());
    }
}
