<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Extension\QueryExtensions;
use Linked\Meta\LiteralType;
use Linked\Meta\PropertyShape;
use Linked\Model\Count;
use Linked\Model\Field;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Value;
use Linked\Node;
use Linked\NodeReference;
use Linked\TypedLiteral;

/**
 * The literals of a property with many values, or of many nodes. An extension has a class below this one for the aggregates
 * of its datatype; see {@see call()}.
 *
 * @template TValue of string|int|float|bool|\DateTimeInterface|TypedLiteral|Node
 * @template TMember of LiteralExpression<TValue>
 */
class LiteralSet implements Operand, Selectable
{
    use ExplainsMistakes;
    use SharesNodes;

    /** @internal */
    final public function __construct(
        private Path $path,
        private readonly LiteralType $type,
    ) {}

    /**
     * Whether one of them is the given value.
     *
     * @param TValue|TypedLiteral|\BackedEnum|Operand $value
     */
    public function equals(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand|null $value): BooleanExpression
    {
        $method = $this->method('equals');
        Values::refuseOtherKind($this->type, $value, $method);

        return new BooleanExpression(new Operation('=', Days::together([Values::usable($this->path, $method), Values::of($value, $method)])));
    }

    /** How many there are. */
    public function size(): NumberExpression
    {
        return new NumberExpression(new Count($this->path));
    }

    /** @return TMember */
    public function min(): LiteralExpression
    {
        return $this->aggregate('min');
    }

    /** @return TMember */
    public function max(): LiteralExpression
    {
        return $this->aggregate('max');
    }

    /** @internal */
    public function toValue(): Value
    {
        return $this->path;
    }

    /** @internal */
    public function toField(): Field
    {
        return new PathField($this->path);
    }

    public function __get(string $name): never
    {
        throw new QueryException(\sprintf('%s have no property "%s": they are literals.', ucfirst($this->describe()), $name));
    }

    /**
     * An aggregate of a query extension over these values.
     *
     * @template T of LiteralExpression
     *
     * @param class-string<T> $result       what it gives
     * @param string          $aggregate    its name with that of the extension, like `geo.union`
     * @param mixed           ...$arguments values, and other expressions
     *
     * @return T
     */
    final protected function call(string $result, string $aggregate, mixed ...$arguments): LiteralExpression
    {
        $method = $this->method(substr((string) strrchr('.' . $aggregate, '.'), 1));
        if (QueryExtensions::has($aggregate) && !QueryExtensions::hasAggregate($aggregate)) {
            throw new QueryException(\sprintf('%s would give a value for each of many. Only an aggregate can be called on them all.', $method));
        }

        return new $result(TypedExpression::called($aggregate, $method, $this->path, $arguments));
    }

    /** @return TMember */
    private function aggregate(string $name): LiteralExpression
    {
        // @phpstan-ignore return.type (the literal type says which class it is)
        return LiteralExpression::typed($this->type, new Operation($name, [Values::usable($this->path, $this->method($name))]));
    }

    protected function advise(string $method): string
    {
        $segments = $this->path->segments;
        $last = array_pop($segments);
        $names = array_map(static fn(PropertyShape $segment) => $segment->member, $segments);

        if (LiteralExpression::lacksDatatype($last)) {
            return LiteralExpression::ADVICE_ON_DATATYPE;
        }

        return $last === null || $last->isMany() || !(new Path($segments))->isMany() ? '' : \sprintf(
            ' To ask it of each node, write $p->%s->some(fn ($x) => $x->%s->%s(…)).',
            implode('->', $names),
            $last->member,
            $method,
        );
    }

    protected function sharedPath(): Path
    {
        return $this->path;
    }

    protected function withSharedPath(Path $path): static
    {
        $next = clone $this;
        $next->path = $path;

        return $next;
    }

    protected function method(string $name): string
    {
        return \sprintf('%s() on %s', $name, $this->describe());
    }

    protected function describe(): string
    {
        return \sprintf('%s (many literals)', $this->path->last()?->describe());
    }
}
