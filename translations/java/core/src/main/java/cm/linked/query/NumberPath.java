package cm.linked.query;

import cm.linked.wire.PropertyPath;
import cm.linked.wire.Term;
import java.util.function.Function;

/**
 * A property with one number at most.
 */
public final class NumberPath extends NumberExpression {

    NumberPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public NumberPath filter(Function<NumberExpression, ? extends Condition> condition) {
        NumberExpression value = new NumberExpression(new Term.Path(PropertyPath.SELF));
        return new NumberPath(route.filtered(Terms.of(condition.apply(value)), null));
    }
}
