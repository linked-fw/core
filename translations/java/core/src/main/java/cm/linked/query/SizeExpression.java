package cm.linked.query;

import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.util.Collection;
import java.util.List;

/**
 * The number of values of a set: something to select, to compare with a number, an expression or another count, or to
 * give to a method of a property: {@code m.count.plus(m.scores.size())}. It cannot be computed with itself, and is no
 * argument of a computed value, because the JSON has no form for that.
 */
public final class SizeExpression extends Selection.Item implements NumberOperand {

    private final Route set;

    SizeExpression(Route set) {
        this.set = set;
    }

    /** Whether there are exactly so many. */
    public BooleanExpression eq(Number count) {
        return compare("=", Terms.of(count));
    }

    /** Whether there are exactly so many. */
    public BooleanExpression eq(NumberExpression count) {
        return compare("=", Terms.of(count));
    }

    /** Whether there are exactly so many. */
    public BooleanExpression eq(SizeExpression count) {
        return compare("=", Terms.of(count));
    }

    /** Whether there are more or fewer. */
    public BooleanExpression neq(Number count) {
        return compare("!=", Terms.of(count));
    }

    /** Whether there are more or fewer. */
    public BooleanExpression neq(NumberExpression count) {
        return compare("!=", Terms.of(count));
    }

    /** Whether there are more or fewer. */
    public BooleanExpression neq(SizeExpression count) {
        return compare("!=", Terms.of(count));
    }

    /** Whether there are more. */
    public BooleanExpression gt(Number count) {
        return compare(">", Terms.of(count));
    }

    /** Whether there are more. */
    public BooleanExpression gt(NumberExpression count) {
        return compare(">", Terms.of(count));
    }

    /** Whether there are more. */
    public BooleanExpression gt(SizeExpression count) {
        return compare(">", Terms.of(count));
    }

    /** Whether there are so many or more. */
    public BooleanExpression gte(Number count) {
        return compare(">=", Terms.of(count));
    }

    /** Whether there are so many or more. */
    public BooleanExpression gte(NumberExpression count) {
        return compare(">=", Terms.of(count));
    }

    /** Whether there are so many or more. */
    public BooleanExpression gte(SizeExpression count) {
        return compare(">=", Terms.of(count));
    }

    /** Whether there are fewer. */
    public BooleanExpression lt(Number count) {
        return compare("<", Terms.of(count));
    }

    /** Whether there are fewer. */
    public BooleanExpression lt(NumberExpression count) {
        return compare("<", Terms.of(count));
    }

    /** Whether there are fewer. */
    public BooleanExpression lt(SizeExpression count) {
        return compare("<", Terms.of(count));
    }

    /** Whether there are so many or fewer. */
    public BooleanExpression lte(Number count) {
        return compare("<=", Terms.of(count));
    }

    /** Whether there are so many or fewer. */
    public BooleanExpression lte(NumberExpression count) {
        return compare("<=", Terms.of(count));
    }

    /** Whether there are so many or fewer. */
    public BooleanExpression lte(SizeExpression count) {
        return compare("<=", Terms.of(count));
    }

    /** Whether the number is one of these. */
    public BooleanExpression oneOf(Number... counts) {
        return among(false, Checks.each("The numbers", counts));
    }

    /** Whether the number is one of what these give. */
    public BooleanExpression oneOf(NumberOperand... counts) {
        return among(false, Checks.each("The numbers", counts));
    }

    /** Whether the number is one of those in the collection. */
    public BooleanExpression oneOf(Collection<? extends Number> counts) {
        return among(false, Checks.<Number>ordered(counts));
    }

    /** Whether the number is none of these. */
    public BooleanExpression notOneOf(Number... counts) {
        return among(true, Checks.each("The numbers", counts));
    }

    /** Whether the number is none of what these give. */
    public BooleanExpression notOneOf(NumberOperand... counts) {
        return among(true, Checks.each("The numbers", counts));
    }

    /** Whether the number is none of those in the collection. */
    public BooleanExpression notOneOf(Collection<? extends Number> counts) {
        return among(true, Checks.<Number>ordered(counts));
    }

    /** The count as an argument. */
    Term term() {
        return new Term.Aggregate("count", set.term());
    }

    private BooleanExpression compare(String operator, Term count) {
        return new BooleanExpression(new Term.Binary(operator, term(), count));
    }

    private BooleanExpression among(boolean negated, List<?> counts) {
        return new BooleanExpression(new Term.In(
                negated,
                term(),
                counts.stream()
                        .map(one -> one instanceof SizeExpression size ? size.term() : Terms.of(one))
                        .toList()));
    }

    @Override
    Field toField() {
        return new Field(set.selectable(), null, true, null, set.filter, null);
    }
}
