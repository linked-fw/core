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
    public NumberPath where(Function<NumberExpression, ? extends Condition> condition) {
        return new NumberPath(route.filteredValue(NumberExpression::new, condition));
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public NumberPath sharedAs(String name) {
        return new NumberPath(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public NumberPath sharedWith(Selection.Item named) {
        return new NumberPath(route.sharedWith(named));
    }
}
