package cm.linked.query;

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
        return new NumberPath(route.filteredValue(NumberExpression::new, condition));
    }
}
