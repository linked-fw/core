package cm.linked.query;

import cm.linked.wire.PropertyPath;
import cm.linked.wire.Term;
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
        BooleanExpression value = new BooleanExpression(new Term.Path(PropertyPath.SELF));
        return new BooleanPath(route.filtered(Terms.of(condition.apply(value)), null));
    }
}
