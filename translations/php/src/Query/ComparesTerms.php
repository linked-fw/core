<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Operation;
use Linked\Model\Value;
use Linked\Node;
use Linked\NodeReference;
use Linked\TypedLiteral;

/**
 * What every single value has, node or literal.
 *
 * @template TValue of string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand
 *
 * @internal
 */
trait ComparesTerms
{
    private const COMPARISONS = ['=', '!=', '>', '>=', '<', '<=', 'in', 'not-in'];

    /** @param TValue $value */
    public function equals(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression($this->operation('=', 'equals', $value));
    }

    /** @param iterable<TValue> $values */
    public function oneOf(iterable $values): BooleanExpression
    {
        return new BooleanExpression($this->operation('in', 'oneOf', ...iterator_to_array($values, false)));
    }

    /** @param iterable<TValue> $values */
    public function notOneOf(iterable $values): BooleanExpression
    {
        return new BooleanExpression($this->operation('not-in', 'notOneOf', ...iterator_to_array($values, false)));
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
            $operands[] = $this->operand($argument, $method);
        }

        return new Operation($operation, Days::together($operands));
    }
}
