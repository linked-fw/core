<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Operation;

/** @internal */
trait BooleanMethods
{
    /** A condition on related nodes (`some`, `every`, `none`) has to come first: `$quantifier->and($this)`. */
    public function and(bool|BooleanExpression|AnyExpression|QuantifierCondition $condition): BooleanExpression
    {
        return new BooleanExpression($this->operation('and', 'and', $condition));
    }

    /** A condition on related nodes (`some`, `every`, `none`) has to come first: `$quantifier->or($this)`. */
    public function or(bool|BooleanExpression|AnyExpression|QuantifierCondition $condition): BooleanExpression
    {
        return new BooleanExpression($this->operation('or', 'or', $condition));
    }

    public function not(): BooleanExpression
    {
        return new BooleanExpression($this->operation('not', 'not'));
    }

    abstract protected function operation(string $operation, string $method, mixed ...$arguments): Operation;
}
