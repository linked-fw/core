package cm.linked.query;

/**
 * What an expression can be compared with or computed from: a property, a computed value, the number of members of a
 * set, or a relation, which stands for the nodes it leads to. A set stands for each of its values in turn. {@link
 * Expr#val} makes one of a plain value. Not meant to be implemented.
 *
 * @param <E> the expression of its value
 */
public interface Operand<E extends Expression> {}
