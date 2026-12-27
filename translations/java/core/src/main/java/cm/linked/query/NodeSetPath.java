package cm.linked.query;

import cm.linked.TypedLiteral;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.Shape_;
import cm.linked.wire.Depth;
import cm.linked.wire.Moved;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.Filter;
import cm.linked.wire.Term;
import java.time.temporal.Temporal;
import java.util.List;
import java.util.function.Function;
import java.util.function.UnaryOperator;

/**
 * A set of nodes: what a relation with many values leads to. Generated models add the properties of its members, each
 * read across the whole set: {@code p.friends().name} is the names of all friends.
 *
 * @param <N> the generated model of one member
 * @param <S> the generated model of the set itself
 */
public abstract class NodeSetPath<N extends NodePath<N>, S extends NodeSetPath<N, S>> extends Selection.Item
        implements Operand<AnyExpression> {

    final Route route;

    /** For generated models. */
    protected NodeSetPath(Route route) {
        this.route = route;
    }

    /** Whether some member meets a condition. A {@link #where} right before it holds for the member too. */
    public final SetCondition some(Function<? super N, ? extends Condition> condition) {
        return quantified(condition, UnaryOperator.identity(), false);
    }

    /** Whether there is a member: after a {@link #where}, one that it keeps. */
    public final SetCondition some() {
        return new SetCondition(anybody(false));
    }

    /** Whether there is no member: after a {@link #where}, none that it keeps. */
    public final SetCondition none() {
        return new SetCondition(anybody(true));
    }

    /** Whether every member meets a condition: after a {@link #where}, every one that it keeps. */
    public final SetCondition every(Function<? super N, ? extends Condition> condition) {
        return quantified(
                condition,
                predicate -> predicate instanceof Term.Quantifier || predicate instanceof Term.Chain
                        ? SetCondition.opposite(predicate)
                        : new Term.Not(predicate),
                true);
    }

    /** Whether no member meets a condition: after a {@link #where}, none that it keeps. */
    public final SetCondition none(Function<? super N, ? extends Condition> condition) {
        return quantified(condition, UnaryOperator.identity(), true);
    }

    /** Whether this node is in the set: a reference, or a path such as {@code p.bestFriend()}. */
    public final SetCondition eq(NodeOperand node) {
        Ids.checkShape(route.shape, node, "This comparison");
        Term same = new Term.Binary("=", new Term.Path(PropertyPath.SELF), Terms.of(node));
        return new SetCondition(quantifier(PropertyPath.start(), same, false));
    }

    /**
     * The number of members. Selected, it counts those that a {@link #where} before it keeps. In a condition or a
     * computation there is no place for such a filter, and it is refused.
     */
    public final SizeExpression size() {
        return new SizeExpression(route);
    }

    /** The members that meet a condition: {@code p.friends().where(f -> f.hobby.eq("Chess")).name}. */
    public final S where(Function<? super N, ? extends Condition> condition) {
        PropertyPath path = route.path;
        ShapeDefinition declared = path.last().valueShape();
        Route member = Route.start(route.shape);
        return self(route.filtered(Terms.condition(condition, member(member)), member.path, declared));
    }

    /** The members read as another shape, to reach the properties of that shape. */
    public final <T extends NodeSetPath<?, T>> T as(ShapeType<?, ?, T, ?> shape) {
        return shape.nodes(route.as(shape.definition()));
    }

    /** The classes of the members, whatever their shape says about them. */
    public final Shape_.NodeSet rdfType() {
        return new Shape_.NodeSet(route.then("$type"));
    }

    /** What to read of each member: {@code p.friends().select(f -> fields(f.name, f.hobby))}. */
    public final SubSelect<N> select(Function<? super N, ? extends Selection> selection) {
        return new SubSelect<>(route, this::member, selection);
    }

    /** Every property of the members' shape. */
    public final SubSelect<N> selectAll() {
        return new SubSelect<>(route, this::member, FieldSet.labels(route.shape));
    }

    /** What a component needs of each member: the selection of a query, or a {@link FieldSet}. */
    public final Selection.Item preloadFor(Fragment component) {
        return SubSelect.preload(route, component);
    }

    private SetCondition quantified(
            Function<? super N, ? extends Condition> condition, UnaryOperator<Term> form, boolean negated) {
        return Depth.guard(() -> {
            Route member = Route.start(route.shape);
            Term predicate = Terms.condition(condition, member(member));
            return new SetCondition(quantifier(member.path, form.apply(predicate), negated));
        });
    }

    private Term anybody(boolean negated) {
        return quantifier(
                PropertyPath.start(), new Term.Call("BOUND", List.of(new Term.Path(PropertyPath.SELF))), negated);
    }

    /**
     * A condition on the members. The filter is a part of it: every one that it keeps meets p when none is kept and does
     * not meet p. A filter on an earlier step makes the condition one about the members there: that some of what they
     * lead to meets it.
     */
    private Term quantifier(PropertyPath member, Term predicate, boolean negated) {
        route.checkSubject();
        PropertyPath path = route.path;
        Filter filter = route.filter;
        if (filter == null) {
            return set(path, route.shape, member, predicate, negated);
        } else if (filter.segment() == path.length() - 1) {
            return set(path, route.shape, member, Terms.both(kept(filter, member), predicate), negated);
        }
        int steps = filter.segment() + 1;
        PropertyPath earlier = PropertyPath.start();
        Term further = set(path.after(earlier, steps), route.shape, member, predicate, false);
        Term both = Terms.both(kept(filter, earlier), further);
        return set(path.first(steps), filter.read(), earlier, both, negated);
    }

    /** The condition of a filter, about this member. */
    private static Term kept(Filter filter, PropertyPath member) {
        return new Moved(filter.member(), member).term(filter.condition());
    }

    private static Term set(
            PropertyPath path, ShapeDefinition read, PropertyPath member, Term predicate, boolean none) {
        ShapeDefinition declared = Route.declaredShape(path.last());
        boolean cast = declared == null || !read.id().equals(declared.id());
        return new Term.Quantifier(path, cast ? read : null, read, member, predicate, none);
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same node. A row is there only
     * when they have one in common.
     */
    public final S sharedAs(String name) {
        return self(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public final S sharedWith(Selection.Item named) {
        return self(route.sharedWith(named));
    }

    @Override
    final Field toField() {
        return route.field(false, null);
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

    /** A literal of each member, of a datatype of its own. */
    protected <T extends TypedLiteral> TypedSetPath<T> literals(String label) {
        return new TypedSetPath<>(route.then(label));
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
