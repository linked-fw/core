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
}
