package cm.linked.query;

import cm.linked.TypedLiteral;
import java.util.function.Function;

/**
 * A property with one literal at most, of a datatype of its own.
 *
 * @param <T> the Java type of the value
 */
public final class TypedPath<T extends TypedLiteral> extends TypedExpression<T> {

    TypedPath(Route route) {
        super(route);
    }

    /** The value, when it meets a condition. */
    public TypedPath<T> where(Function<TypedExpression<T>, ? extends Condition> condition) {
        return new TypedPath<>(route.filteredValue(TypedExpression<T>::new, condition));
    }

    /**
     * The same path, whose end has a name: all paths of a select with one name end at the same value. A row is there only
     * when they have one in common.
     */
    public TypedPath<T> sharedAs(String name) {
        return new TypedPath<>(route.sharedAs(name));
    }

    /** The same path, which ends where a named one ends: {@link #sharedAs} with the name of that path. */
    public TypedPath<T> sharedWith(Selection.Item named) {
        return new TypedPath<>(route.sharedWith(named));
    }
}
