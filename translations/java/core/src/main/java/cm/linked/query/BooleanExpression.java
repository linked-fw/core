package cm.linked.query;

import cm.linked.wire.Term;

/** A computed truth, such as {@code p.name.eq("Moa")}. It is a condition, and can be selected like any value. */
public final class BooleanExpression extends BooleanValue implements Condition {

    BooleanExpression(Term term) {
        super(term);
    }
}
