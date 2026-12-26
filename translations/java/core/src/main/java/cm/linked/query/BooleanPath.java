package cm.linked.query;

import java.util.function.Function;

/**
 * A property with one boolean at most. It is a condition by itself, {@code where(p -> p.isActive)}: whether it is true. A
 * node without a value does not meet it, and meets {@code p.isActive.not()}.
 */
public final class BooleanPath extends BooleanValue implements Condition {

    BooleanPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public BooleanPath where(Function<BooleanExpression, ? extends Condition> condition) {
        return new BooleanPath(route.filteredValue(BooleanExpression::new, condition));
    }
}
