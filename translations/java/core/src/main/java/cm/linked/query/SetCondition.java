package cm.linked.query;

import cm.linked.wire.DebugText;
import cm.linked.wire.Depth;
import cm.linked.wire.Term;

/**
 * A condition on the members of a set, such as {@code p.friends().some(f -> f.name.eq("Moa"))}.
 *
 * <p>It combines with other conditions in either order. The JSON only has a form with the set first, so {@code
 * p.name.eq("Semmy").and(p.friends().some(…))} is written as {@code p.friends().some(…).and(p.name.eq("Semmy"))}.
 */
public final class SetCondition implements Condition {

    private final Term term;

    SetCondition(Term term) {
        this.term = term;
    }

    Term term() {
        return term;
    }

    /** Whether this and the other condition both hold. */
    public SetCondition and(Condition other) {
        return new SetCondition(new Term.Chain("and", term, Terms.part(Terms.of(other))));
    }

    /** Whether this or the other condition holds, or both. */
    public SetCondition or(Condition other) {
        return new SetCondition(new Term.Chain("or", term, Terms.part(Terms.of(other))));
    }

    /** Whether this does not hold. */
    public SetCondition not() {
        return Depth.guard(() -> new SetCondition(opposite(term)));
    }

    @Override
    public String toString() {
        return DebugText.of(this, "");
    }

    /** The opposite of a condition, pushed down to the sets in it and to the conditions chained to them. */
    static Term opposite(Term term) {
        if (term instanceof Term.Quantifier set) {
            return new Term.Quantifier(
                    set.path(), set.castTo(), set.memberShape(), set.member(), set.predicate(), !set.negated());
        } else if (term instanceof Term.Chain chain) {
            String operator = chain.operator().equals("and") ? "or" : "and";
            return new Term.Chain(operator, opposite(chain.left()), opposite(chain.right()));
        } else if (term instanceof Term.Not not) {
            return not.condition();
        }
        return new Term.Not(term);
    }
}
