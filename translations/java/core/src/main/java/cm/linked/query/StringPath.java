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
    public StringPath where(Function<StringExpression, ? extends Condition> condition) {
        return new StringPath(route.filteredValue(StringExpression::new, condition));
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public StringPath sharedAs(String name) {
        return new StringPath(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public StringPath sharedWith(Selection.Item named) {
        return new StringPath(route.sharedWith(named));
    }
}
