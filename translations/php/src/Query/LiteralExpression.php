<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\LiteralType;
use Linked\Meta\PropertyShape;
use Linked\Model\ComputedField;
use Linked\Model\Count;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Scope;
use Linked\Model\Value;
use Linked\NodeReference;
use Linked\Ontology\Xsd;
use Linked\TypedLiteral;

/**
 * One literal in a query: a property, or something computed.
 *
 * @template TValue of string|int|float|bool|\DateTimeInterface|TypedLiteral|NodeReference
 */
abstract class LiteralExpression implements Operand, Selectable
{
    use ExplainsMistakes;
    use SharesNodes;

    /** @use ComparesTerms<TValue|TypedLiteral|\BackedEnum|Operand> */
    use ComparesTerms;

    /** @internal */
    final public const ADVICE_ON_DATATYPE = ' Its shape does not say of what datatype it is, and an `array` or `mixed` property does not either. For the methods of a type, that of an extension too, name it: `datatype: …`.';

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
     * @return StringExpression|NumberExpression|BooleanExpression|DateExpression|TypedExpression|AnyExpression
     */
    public static function typed(LiteralType $type, Value $value, bool $isComputed = false): self
    {
        return match ($type) {
            LiteralType::String => new StringExpression($value, $isComputed),
            LiteralType::Number => new NumberExpression($value, $isComputed),
            LiteralType::Boolean => new BooleanExpression($value, $isComputed),
            LiteralType::Date => new DateExpression($value, $isComputed),
            LiteralType::Typed => new TypedExpression($value, $isComputed),
            LiteralType::Any => new AnyExpression($value, $isComputed),
        };
    }

    /** @param TValue|TypedLiteral|\BackedEnum|Operand $value */
    public function notEquals(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand|null $value): BooleanExpression
    {
        return new BooleanExpression($this->operation('!=', 'notEquals', $value));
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

    /** @param \Closure(Value): mixed $member what the closure is given */
    protected function filtered(\Closure $condition, \Closure $member): static
    {
        $method = $this->method('where');
        $path = $this->value;
        if (!$path instanceof Path || $path->segments === []) {
            throw new QueryException(\sprintf('%s: only a property can be filtered.', $method));
        }
        if ($path->filter !== null) {
            throw new QueryException(\sprintf('%s: a path can be filtered once.', $method));
        }

        $scope = new Scope();
        $met = Callbacks::condition($condition, $member(new Path(scope: $scope)), $method);

        return $this->replacedBy($path->filtered($path->last()?->datatype === Xsd::date->value ? Days::filter($met) : $met, $scope));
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
            $this->value instanceof Count => new PathField($this->value->path instanceof Path ? $this->value->path : throw new QueryException('The number of values of a context cannot be selected or sorted by: it is the same for every node. Read it with a query for the context.'), isCount: true),
            default => new ComputedField($this->value, $this->type()),
        };
    }

    public function __get(string $name): never
    {
        throw new QueryException(\sprintf('%s has no property "%s": it is a literal.', ucfirst($this->describe()), $name));
    }

    abstract protected function type(): LiteralType;

    protected function advise(string $method): string
    {
        return $this->value instanceof Path && self::lacksDatatype($this->value->last()) ? self::ADVICE_ON_DATATYPE : '';
    }

    /**
     * Whether its shape does not say what its literals are, so that nothing here can.
     *
     * @internal
     */
    final public static function lacksDatatype(?PropertyShape $property): bool
    {
        return $property !== null && $property->datatype === null && $property->literalType === LiteralType::Any;
    }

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

    protected function refuseOtherKind(mixed $value, string $method): void
    {
        Values::refuseOtherKind($this->type(), $value, $method);
    }

    protected function operand(mixed $value, string $method): Value
    {
        return Values::of($value, $method);
    }

    protected function sharedPath(): ?Path
    {
        return $this->value instanceof Path && !$this->isComputed ? $this->value : null;
    }

    protected function withSharedPath(Path $path): static
    {
        return $this->replacedBy($path);
    }

    /** Another value of the same type. */
    protected function replacedBy(Value $value): static
    {
        $next = clone $this;
        $next->value = $value;

        return $next;
    }
}
