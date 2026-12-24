<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Count;
use Linked\Model\Operation;
use Linked\Model\Value;
use Linked\Node;
use Linked\NodeReference;

/**
 * What every single value has, node or literal.
 *
 * @template TValue of string|int|float|bool|\DateTimeInterface|\BackedEnum|NodeReference|Operand
 *
 * @internal
 */
trait ComparesTerms
{
    private const COMPARISONS = ['=', '!=', '>', '>=', '<', '<=', 'in', 'not-in'];

    /** @param TValue $value */
    public function equals(string|int|float|bool|\DateTimeInterface|\BackedEnum|NodeReference|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression($this->operation('=', 'equals', $value));
    }

    /** @param iterable<TValue> $values */
    public function oneOf(iterable $values): BooleanExpression
    {
        return new BooleanExpression($this->membership('in', 'oneOf', $values));
    }

    /** @param iterable<TValue> $values */
    public function notOneOf(iterable $values): BooleanExpression
    {
        return new BooleanExpression($this->membership('not-in', 'notOneOf', $values));
    }

    public function isDefined(): BooleanExpression
    {
        return new BooleanExpression($this->operation('BOUND', 'isDefined'));
    }

    public function isNotDefined(): BooleanExpression
    {
        return new BooleanExpression(new Operation('not', [$this->operation('BOUND', 'isNotDefined')]));
    }

    /** The value as a string: the text of a literal, the IRI of a node. */
    public function str(): StringExpression
    {
        return new StringExpression($this->operation('STR', 'str'));
    }

    public function isIri(): BooleanExpression
    {
        return new BooleanExpression($this->operation('isIRI', 'isIri'));
    }

    public function isBlank(): BooleanExpression
    {
        return new BooleanExpression($this->operation('isBlank', 'isBlank'));
    }

    /** How many different values there are, over all results. */
    public function countDistinct(): NumberExpression
    {
        return new NumberExpression($this->operation('count', 'countDistinct'));
    }

    /** @param iterable<TValue> $values */
    private function membership(string $operation, string $method, iterable $values): Operation
    {
        if ($this->toValue() instanceof Count) {
            throw new QueryException(\sprintf('A count has no %s(): core would compare the values, not how many there are. Compare it with each number: ->equals(1)->or(…).', $method));
        }

        $values = iterator_to_array($values, false);
        array_walk($values, fn(mixed $value) => Values::refuseCast($value, $this->method($method)));

        return $this->operation($operation, $method, ...$values);
    }

    abstract protected function operand(mixed $value, string $method): Value;

    /** Refuses a value that this one is never equal to. Of a node, {@see operand()} does so. */
    protected function refuseOtherKind(mixed $value, string $method): void {}

    abstract protected function method(string $name): string;

    /** The operation of a method on this value and the arguments given to it. */
    protected function operation(string $operation, string $method, mixed ...$arguments): Operation
    {
        $method = $this->method($method);
        $value = Values::usable($this->toValue(), $method);
        if ($value instanceof Count && $value->path->isCast && !\in_array($operation, self::COMPARISONS, true)) {
            throw new QueryException(\sprintf('%s: how many values there are behind as() can be compared, not computed with.', $method));
        }
        $operands = [$value];
        foreach ($arguments as $argument) {
            if (\in_array($operation, self::COMPARISONS, true)) {
                $this->refuseOtherKind($argument, $method);
            }
            // Core can compute with a count only as the first value, so what follows one is written as it is meant.
            $isCount = $argument instanceof Operand && $argument->toValue() instanceof Count && Values::startsFromCount($value);
            if ($isCount) {
                Values::refuseCast($argument, $method);
            }
            $operands[] = $isCount ? $argument->toValue() : $this->operand($argument, $method);
        }

        return new Operation($operation, Days::together($operands));
    }
}
