package cm.linked.query;

import cm.linked.wire.PropertyPath;
import cm.linked.wire.Term;
import java.util.function.Function;

/** A property with one literal at most, of any type. */
public final class AnyPath extends AnyExpression {

    AnyPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public AnyPath filter(Function<AnyExpression, ? extends Condition> condition) {
        AnyExpression value = new AnyExpression(new Term.Path(PropertyPath.SELF));
        return new AnyPath(route.filtered(Terms.of(condition.apply(value)), null));
    }
}
