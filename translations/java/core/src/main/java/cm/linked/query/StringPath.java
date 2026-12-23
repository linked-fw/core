package cm.linked.query;

import cm.linked.wire.PropertyPath;
import cm.linked.wire.Term;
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
        StringExpression value = new StringExpression(new Term.Path(PropertyPath.SELF));
        return new StringPath(route.filtered(Terms.of(condition.apply(value)), null));
    }
}
