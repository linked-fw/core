<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Operation;

/** @internal */
trait BooleanMethods
{
    /**
     * With a condition on related nodes (`some`, `every`, `none`), in either order, that one is written first.
     *
     * @return ($condition is QuantifierCondition ? QuantifierCondition : BooleanExpression)
     */
    public function and(bool|BooleanExpression|AnyExpression|QuantifierCondition $condition): BooleanExpression|QuantifierCondition
    {
        Values::refuseNoCondition($this, $this->method('and'), isPart: true);
        Values::refuseNoCondition($condition, $this->method('and'), isPart: true);

        return $condition instanceof QuantifierCondition ? $condition->and(new BooleanExpression($this->toValue())) : new BooleanExpression($this->operation('and', 'and', $condition));
    }

    /**
     * With a condition on related nodes (`some`, `every`, `none`), in either order, that one is written first.
     *
     * @return ($condition is QuantifierCondition ? QuantifierCondition : BooleanExpression)
     */
    public function or(bool|BooleanExpression|AnyExpression|QuantifierCondition $condition): BooleanExpression|QuantifierCondition
    {
        Values::refuseNoCondition($this, $this->method('or'), isPart: true);
        Values::refuseNoCondition($condition, $this->method('or'), isPart: true);

        return $condition instanceof QuantifierCondition ? $condition->or(new BooleanExpression($this->toValue())) : new BooleanExpression($this->operation('or', 'or', $condition));
    }

    public function not(): BooleanExpression
    {
        Values::refuseNoCondition($this, $this->method('not'), isPart: true);

        return new BooleanExpression($this->operation('not', 'not'));
    }

    abstract protected function method(string $name): string;

    abstract protected function operation(string $operation, string $method, mixed ...$arguments): Operation;
}
