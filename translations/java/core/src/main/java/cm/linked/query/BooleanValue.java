package cm.linked.query;

import cm.linked.wire.Term;

/** What a boolean can be compared with and combined: a {@link BooleanPath} or a {@link BooleanExpression}. */
public abstract class BooleanValue extends LiteralExpression<Boolean, BooleanValue, BooleanExpression> {

    BooleanValue(Term term) {
        super(term);
    }

    BooleanValue(Route route) {
        super(route);
    }

    @Override
    final BooleanExpression wrap(Term computed) {
        return new BooleanExpression(computed);
    }

    /** Whether this and the other both hold. */
    public final BooleanExpression and(BooleanValue other) {
        return combine("and", other);
    }

    /** Whether this and a condition on a set both hold. */
    public final SetCondition and(SetCondition other) {
        return Checks.given(other, "The condition").and(wrap(truth()));
    }

    /** Whether this or the other holds, or both. */
    public final BooleanExpression or(BooleanValue other) {
        return combine("or", other);
    }

    /** Whether this or a condition on a set holds, or both. */
    public final SetCondition or(SetCondition other) {
        return Checks.given(other, "The condition").or(wrap(truth()));
    }

    /** Whether this does not hold. A property without a value does not hold either, so this finds those nodes too. */
    public final BooleanExpression not() {
        return wrap(new Term.Not(truth()));
    }

    private BooleanExpression combine(String operator, BooleanValue other) {
        return wrap(new Term.Binary(
                operator, truth(), Checks.given(other, "The condition").truth()));
    }

    /** This as a part of a condition. */
    private Term truth() {
        return Terms.part(term());
    }
}
