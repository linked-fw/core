<?php

declare(strict_types=1);

namespace Linked\Query;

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
        $values = iterator_to_array($values, false);
        if (!$this->toValue() instanceof Count) {
            // In a list, core takes a count only beside a count.
            array_walk($values, fn(mixed $value) => $value instanceof Operand ? Values::of($value, $this->method($method)) : null);
        }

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
        $operands = [$value];
        foreach ($arguments as $argument) {
            if (\in_array($operation, self::COMPARISONS, true)) {
                $this->refuseOtherKind($argument, $method);
            }
            // Of one that starts from a count, core has only the comparisons; what follows it is written as it is meant.
            $operands[] = Values::startsFromCount($value) && $argument instanceof Operand && $argument->toValue() instanceof Count
                ? Values::besideProperty($argument, $method)
                : $this->operand($argument, $method);
        }

        return new Operation($operation, Days::together($operands));
    }
}
