package cm.linked.query;

/**
 * What stands for a number in a list of {@code oneOf}: an expression, the size of a set, or a constant as {@code
 * Expr.val(7)}, in any mix.
 */
public sealed interface NumberOperand permits NumberExpression, SizeExpression {}
