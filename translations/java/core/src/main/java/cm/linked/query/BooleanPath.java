package cm.linked.query;

import java.util.function.Function;

/**
 * A property with one boolean at most.
 */
public final class BooleanPath extends BooleanValue {

    BooleanPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public BooleanPath filter(Function<BooleanExpression, ? extends Condition> condition) {
        return new BooleanPath(route.filteredValue(BooleanExpression::new, value -> {
            Condition given = Checks.call(condition, value, "The condition");
            Terms.compared(Terms.of(given));
            return given;
        }));
    }
}
