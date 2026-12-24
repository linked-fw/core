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

    /** Whether this and the other condition both hold. */
    public final BooleanExpression and(BooleanExpression other) {
        return wrap(binary("and", Terms.of(other)));
    }

    /** Whether this and a condition on a set both hold. */
    public final SetCondition and(SetCondition other) {
        return Checks.given(other, "The condition").and(wrap(Terms.compared(term())));
    }

    /** Whether this or the other condition holds, or both. */
    public final BooleanExpression or(BooleanExpression other) {
        return wrap(binary("or", Terms.of(other)));
    }

    /** Whether this or a condition on a set holds, or both. */
    public final SetCondition or(SetCondition other) {
        return Checks.given(other, "The condition").or(wrap(Terms.compared(term())));
    }

    /** Whether this does not hold. */
    public final BooleanExpression not() {
        return wrap(new Term.Not(term()));
    }
}
