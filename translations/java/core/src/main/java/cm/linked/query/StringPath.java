package cm.linked.query;

import java.util.function.Function;

/**
 * A property with one string at most.
 */
public final class StringPath extends StringExpression {

    StringPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public StringPath filter(Function<StringExpression, ? extends Condition> condition) {
        return new StringPath(route.filteredValue(StringExpression::new, condition));
    }
}
