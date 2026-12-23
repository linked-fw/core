<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Operation;

/** @internal */
trait NumberMethods
{
    private const MAX_POWER = 20;

    public function plus(int|float|Operand $number): NumberExpression
    {
        return new NumberExpression($this->operation('+', 'plus', $number));
    }

    public function minus(int|float|Operand $number): NumberExpression
    {
        return new NumberExpression($this->operation('-', 'minus', $number));
    }

    public function times(int|float|Operand $number): NumberExpression
    {
        return new NumberExpression($this->operation('*', 'times', $number));
    }

    public function divide(int|float|Operand $number): NumberExpression
    {
        return new NumberExpression($this->operation('/', 'divide', $number));
    }

    public function abs(): NumberExpression
    {
        return new NumberExpression($this->operation('ABS', 'abs'));
    }

    public function round(): NumberExpression
    {
        return new NumberExpression($this->operation('ROUND', 'round'));
    }

    public function ceil(): NumberExpression
    {
        return new NumberExpression($this->operation('CEIL', 'ceil'));
    }

    public function floor(): NumberExpression
    {
        return new NumberExpression($this->operation('FLOOR', 'floor'));
    }

    /** The number multiplied with itself: SPARQL has no power function. */
    public function power(int|float $exponent): NumberExpression
    {
        if (!\is_int($exponent) || $exponent < 1 || $exponent > self::MAX_POWER) {
            throw new QueryException(\sprintf('%s takes a whole number from 1 to %d; it got %s.', $this->method('power'), self::MAX_POWER, $exponent));
        }
        $base = Values::usable($this->toValue(), $this->method('power'));
        $result = $base;
        for ($i = 1; $i < $exponent; ++$i) {
            $result = new Operation('*', [$result, $base]);
        }

        return new NumberExpression($result, isComputed: true);
    }

    abstract protected function operation(string $operation, string $method, mixed ...$arguments): Operation;

    abstract protected function method(string $name): string;
}
