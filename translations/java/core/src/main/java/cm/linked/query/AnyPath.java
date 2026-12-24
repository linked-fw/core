package cm.linked.query;

import java.util.function.Function;

/** A property with one literal at most, of any type. */
public final class AnyPath extends AnyExpression {

    AnyPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public AnyPath filter(Function<AnyExpression, ? extends Condition> condition) {
        return new AnyPath(route.filteredValue(AnyExpression::new, condition));
    }
}
