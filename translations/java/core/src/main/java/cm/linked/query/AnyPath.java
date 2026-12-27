package cm.linked.query;

import java.util.function.Function;

/** A property with one literal at most, of any type. */
public final class AnyPath extends AnyExpression {

    AnyPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public AnyPath where(Function<AnyExpression, ? extends Condition> condition) {
        return new AnyPath(route.filteredValue(AnyExpression::new, condition));
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public AnyPath sharedAs(String name) {
        return new AnyPath(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public AnyPath sharedWith(Selection.Item named) {
        return new AnyPath(route.sharedWith(named));
    }
}
