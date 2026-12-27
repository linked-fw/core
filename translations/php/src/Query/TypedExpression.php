<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Extension\QueryExtensions;
use Linked\Meta\LiteralType;
use Linked\Model\Operation;
use Linked\Model\Value;
use Linked\TypedLiteral;

/**
 * A literal of a datatype that PHP has no value for. An extension has a class below this one for its own datatype, with a
 * method for each function:
 *
 *     public function distance(Geo|Operand $other): NumberExpression
 *     {
 *         return $this->call(NumberExpression::class, 'geo.distance', $other);
 *     }
 *
 * @extends LiteralExpression<TypedLiteral>
 */
class TypedExpression extends LiteralExpression
{
    /** @use ComparesOrder<TypedLiteral> */
    use ComparesOrder;

    /** This value, or the given one where there is none. */
    public function defaultTo(TypedLiteral|Operand $value): self
    {
        return new self($this->operation('COALESCE', 'defaultTo', $value));
    }

    /** The least value, over all results. */
    public function min(): self
    {
        return new self($this->operation('min', 'min'));
    }

    /** The greatest value, over all results. */
    public function max(): self
    {
        return new self($this->operation('max', 'max'));
    }

    /**
     * The value only where it meets a condition; for what is selected or sorted by.
     *
     * @param \Closure(self): Condition $condition
     */
    public function where(\Closure $condition): static
    {
        return $this->filtered($condition, static fn(Value $value) => new self($value));
    }

    /**
     * A function of a query extension, called with this value first.
     *
     * @template T of LiteralExpression
     *
     * @param class-string<T> $result       what it gives: an expression class of the library or of an extension
     * @param string          $function     its name with that of the extension, like `geo.distance`
     * @param mixed           ...$arguments values, and other expressions
     *
     * @return T
     */
    final protected function call(string $result, string $function, mixed ...$arguments): LiteralExpression
    {
        return new $result(self::called($function, $this->method(substr((string) strrchr('.' . $function, '.'), 1)), $this->value, $arguments));
    }

    /**
     * @internal
     *
     * @param array<mixed> $arguments
     */
    public static function called(string $function, string $method, Value $value, array $arguments): Operation
    {
        if (!QueryExtensions::has($function)) {
            throw new QueryException(\sprintf('%s: no query extension that is registered has a function "%s".', $method, $function));
        }
        $operands = [Values::usable($value, $method)];
        foreach ($arguments as $argument) {
            $operands[] = Values::of($argument, $method);
        }

        return new Operation($function, $operands);
    }

    protected function type(): LiteralType
    {
        return LiteralType::Typed;
    }
}
