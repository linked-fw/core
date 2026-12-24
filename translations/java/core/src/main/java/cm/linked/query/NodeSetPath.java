package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.Shape_;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.time.temporal.Temporal;
import java.util.function.Function;

/**
 * A set of nodes: what a relation with many values leads to. Generated models add the properties of its members, each
 * read across the whole set: {@code p.friends().name} is the names of all friends.
 *
 * @param <N> the generated model of one member
 * @param <S> the generated model of the set itself
 */
public abstract class NodeSetPath<N extends NodePath<N>, S extends NodeSetPath<N, S>> extends Selection.Item {

    final Route route;

    /** For generated models. */
    protected NodeSetPath(Route route) {
        this.route = route;
    }

    /** Whether some member meets a condition. */
    public final SetCondition any(Function<? super N, ? extends Condition> condition) {
        return new SetCondition(quantifier(predicate(condition), false));
    }

    /** Whether every member meets a condition. */
    public final SetCondition all(Function<? super N, ? extends Condition> condition) {
        Term predicate = predicate(condition);
        boolean aboutSet = predicate instanceof Term.Quantifier || predicate instanceof Term.Chain;
        return new SetCondition(
                quantifier(aboutSet ? SetCondition.opposite(predicate) : new Term.Not(predicate), true));
    }

    /** Whether no member meets a condition. */
    public final SetCondition none(Function<? super N, ? extends Condition> condition) {
        return new SetCondition(quantifier(predicate(condition), true));
    }

    /** Whether this node is in the set. */
    public final SetCondition has(NodeReference node) {
        Term isNode = new Term.Binary("=", new Term.Path(PropertyPath.SELF), Terms.of(node));
        return new SetCondition(quantifier(isNode, false));
    }

    /** The number of members. Selected, it counts all of them: the JSON has no place for a {@link #filter}
     * before it. In a condition or a computation such a filter is refused. */
    public final SizeExpression size() {
        return new SizeExpression(route);
    }

    /** The members that meet a condition: {@code p.friends().filter(f -> f.hobby.eq("Chess")).name}. */
    public final S filter(Function<? super N, ? extends Condition> condition) {
        PropertyPath path = route.path;
        ShapeDefinition declared = path.last().valueShape();
        return self(route.filtered(predicate(condition), declared));
    }

    /** The members read as another shape, to reach the properties of that shape. */
    public final <T extends NodeSetPath<?, T>> T as(ShapeType<?, T, ?> shape) {
        return shape.nodes(route.as(shape.definition()));
    }

    /** The classes of the members, whatever their shape says about them. */
    public final Shape_.NodeSet rdfType() {
        return new Shape_.NodeSet(route.then("$type"));
    }

    /** What to read of each member: {@code p.friends().select(f -> fields(f.name, f.hobby))}. */
    public final SubSelect<N> select(Function<? super N, ? extends Selection> selection) {
        return new SubSelect<>(route, this::member, Fields.nested(selection.apply(member(Route.start(route.shape)))));
    }

    /** Every property of the members' shape. */
    public final SubSelect<N> selectAll() {
        return new SubSelect<>(route, this::member, FieldSet.labels(route.shape));
    }

    /** What a component needs of each member: the selection of a query, or a {@link FieldSet}. */
    public final Selection.Item preload(Fragment component) {
        return SubSelect.preload(route, component);
    }

    private Term predicate(Function<? super N, ? extends Condition> condition) {
        return Terms.of(condition.apply(member(Route.start(route.shape))));
    }

    private Term quantifier(Term predicate, boolean negated) {
        route.checkUnfiltered();
        ShapeDefinition declared = Route.declaredShape(route.path.last());
        boolean cast = declared == null || !route.shape.id().equals(declared.id());
        return new Term.Quantifier(route.path, cast ? route.shape : null, route.shape, predicate, negated);
    }

    @Override
    final Field toField() {
        return new Field(route.selectable(), null, false, null, route.filter, null);
    }

    /** The model of one member. */
    protected abstract N member(Route place);

    /** The same model at another place. */
    protected abstract S self(Route place);

    /** A string of each member. */
    protected StringSetPath strings(String label) {
        return new StringSetPath(route.then(label));
    }

    /** A number of each member. */
    protected NumberSetPath numbers(String label) {
        return new NumberSetPath(route.then(label));
    }

    /** A boolean of each member. */
    protected BooleanSetPath bools(String label) {
        return new BooleanSetPath(route.then(label));
    }

    /** A date of each member. */
    protected <T extends Temporal> DateTimeSetPath<T> dateTimes(String label) {
        return new DateTimeSetPath<>(route.then(label));
    }

    /** A property with literals of any type. */
    protected AnySetPath values(String label) {
        return new AnySetPath(route.then(label));
    }

    /** An ordered list of each member. */
    protected ListPath list(String label) {
        return new ListPath(route.then(label));
    }

    /** The place a relation of the members leads to. */
    protected final Route to(String label) {
        return route.then(label);
    }
}
