package cm.linked.query;

import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;

/** The number of values of a set. */
public final class SizeExpression extends NumberExpression {

    private final Route set;

    SizeExpression(Route set) {
        super((Term) null);
        this.set = set;
    }

    @Override
    Term term() {
        return new Term.Aggregate("count", set.term());
    }

    @Override
    Field toField() {
        return new Field(set.selectable(), null, true, null, null, null);
    }
}
