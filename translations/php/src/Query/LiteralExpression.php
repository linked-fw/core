<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\LiteralType;
use Linked\Model\ComputedField;
use Linked\Model\ContextId;
use Linked\Model\Count;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Value;
use Linked\NodeReference;
use Linked\Ontology\Xsd;

/**
 * One literal in a query: a property, or something computed.
 *
 * @template TValue of string|int|float|bool|\DateTimeInterface|NodeReference
 */
abstract class LiteralExpression implements Operand, Selectable
{
    use ExplainsMistakes;

    /** @use ComparesTerms<TValue|\BackedEnum|Operand> */
    use ComparesTerms;

    /**
     * @internal
     *
     * @param bool $isComputed whether it is a computed value even when it is a property as it is
     */
    final public function __construct(
        protected Value $value,
        private readonly bool $isComputed = false,
    ) {}

    /**
     * @internal
     *
     * @return StringExpression|NumberExpression|BooleanExpression|DateExpression|AnyExpression
     */
    public static function typed(LiteralType $type, Value $value, bool $isComputed = false): self
    {
        return match ($type) {
            LiteralType::String => new StringExpression($value, $isComputed),
            LiteralType::Number => new NumberExpression($value, $isComputed),
            LiteralType::Boolean => new BooleanExpression($value, $isComputed),
            LiteralType::Date => new DateExpression($value, $isComputed),
            LiteralType::Any => new AnyExpression($value, $isComputed),
        };
    }

    /** @param TValue|\BackedEnum|Operand $value */
    public function notEquals(string|int|float|bool|\DateTimeInterface|\BackedEnum|NodeReference|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression($this->operation('!=', 'notEquals', $value));
    }

    /**
     * This value, or the given one where there is none.
     *
     * @param TValue|\BackedEnum|Operand $value
     */
    public function defaultTo(string|int|float|bool|\DateTimeInterface|\BackedEnum|NodeReference|Operand|null $value): static
    {
        return $this->replacedBy($this->operation('COALESCE', 'defaultTo', $value));
    }

    /** The language tag. */
    public function lang(): StringExpression
    {
        return new StringExpression($this->operation('LANG', 'lang'));
    }

    /** The IRI of the datatype. */
    public function datatype(): StringExpression
    {
        return new StringExpression($this->operation('DATATYPE', 'datatype'));
    }

    /** The node whose IRI this is. */
    public function iri(): StringExpression
    {
        return new StringExpression($this->operation('IRI', 'iri'));
    }

    public function isLiteral(): BooleanExpression
    {
        return new BooleanExpression($this->operation('isLiteral', 'isLiteral'));
    }

    public function isNumeric(): BooleanExpression
    {
        return new BooleanExpression($this->operation('isNumeric', 'isNumeric'));
    }

    public function md5(): StringExpression
    {
        return new StringExpression($this->operation('MD5', 'md5'));
    }

    public function sha256(): StringExpression
    {
        return new StringExpression($this->operation('SHA256', 'sha256'));
    }

    public function sha512(): StringExpression
    {
        return new StringExpression($this->operation('SHA512', 'sha512'));
    }

    /** The least value, over all results. */
    public function min(): static
    {
        return $this->replacedBy($this->operation('min', 'min'));
    }

    /** The greatest value, over all results. */
    public function max(): static
    {
        return $this->replacedBy($this->operation('max', 'max'));
    }

    /**
     * The value only where it meets a condition; for what is selected or sorted by.
     *
     * @param \Closure(static): Condition $condition
     */
    public function where(\Closure $condition): static
    {
        $method = $this->method('where');
        if (!$this->value instanceof Path || $this->value->segments === []) {
            throw new QueryException(\sprintf('%s: only a property can be filtered.', $method));
        }
        if ($this->value->filter !== null) {
            throw new QueryException(\sprintf('%s: a path can be filtered once.', $method));
        }

        $met = Callbacks::condition($condition, $this->replacedBy(new Path()), $method);

        return $this->replacedBy($this->value->filtered($this->value->last()?->datatype === Xsd::date->value ? Days::filter($met) : $met));
    }

    /** @internal */
    public function toValue(): Value
    {
        return $this->value;
    }

    /** @internal */
    public function toField(): Field
    {
        return match (true) {
            $this->isComputed => new ComputedField($this->value, $this->type()),
            $this->value instanceof Path => new PathField($this->value),
            $this->value instanceof ContextId => throw new QueryException(\sprintf('A property of the context "%s" cannot be selected as it is: core would read it off every node instead. Compute with it, or read it with a query for that node.', $this->value->name)),
            $this->value instanceof Count => new PathField($this->value->path, isCount: true),
            default => new ComputedField($this->value, $this->type()),
        };
    }

    public function __get(string $name): never
    {
        throw new QueryException(\sprintf('%s has no property "%s": it is a literal.', ucfirst($this->describe()), $name));
    }

    abstract protected function type(): LiteralType;

    protected function describe(): string
    {
        $property = $this->value instanceof Path ? $this->value->last() : null;

        $type = 'a ' . $this->type()->value;

        return $property === null ? $type : \sprintf('%s (%s)', $property->describe(), $type);
    }

    protected function method(string $name): string
    {
        return \sprintf('%s() on %s', $name, $this->describe());
    }

    /** Whether this is a property as it is, of the nodes or of a context. */
    protected function isProperty(): bool
    {
        return !$this->isComputed && ($this->value instanceof ContextId || $this->value instanceof Path && $this->value->segments !== []);
    }

    protected function refuseOtherKind(mixed $value, string $method): void
    {
        Values::refuseOtherKind($this->type(), $value, $method);
    }

    protected function operand(mixed $value, string $method): Value
    {
        return $this->isProperty() ? Values::of($value, $method) : Values::besideComputed($value, $method);
    }

    /** Another value of the same type. */
    private function replacedBy(Value $value): static
    {
        $next = clone $this;
        $next->value = $value;

        return $next;
    }
}
