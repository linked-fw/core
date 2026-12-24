package cm.linked.query;

import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;

/**
 * The number of values of a set: something to select, or to compare with a plain number. It is not an expression, because
 * the JSON has no form for a count that is computed with or compared with another value.
 */
public final class SizeExpression extends Selection.Item {

    private final Route set;

    SizeExpression(Route set) {
        set.checkSubject();
        this.set = set;
    }

    /** Whether there are exactly so many. */
    public BooleanExpression eq(Number count) {
        return compare("=", count);
    }

    /** Whether there are more or fewer. */
    public BooleanExpression neq(Number count) {
        return compare("!=", count);
    }

    /** Whether there are more. */
    public BooleanExpression gt(Number count) {
        return compare(">", count);
    }

    /** Whether there are so many or more. */
    public BooleanExpression gte(Number count) {
        return compare(">=", count);
    }

    /** Whether there are fewer. */
    public BooleanExpression lt(Number count) {
        return compare("<", count);
    }

    /** Whether there are so many or fewer. */
    public BooleanExpression lte(Number count) {
        return compare("<=", count);
    }

    private BooleanExpression compare(String operator, Number count) {
        return new BooleanExpression(
                new Term.Binary(operator, new Term.Aggregate("count", set.term()), Terms.of(count)));
    }

    @Override
    Field toField() {
        if (set.filter != null && set.filter.segment() < set.path.length() - 1) {
            set.checkUnfiltered();
        }
        return new Field(set.selectable(), null, true, null, null, null);
    }
}
