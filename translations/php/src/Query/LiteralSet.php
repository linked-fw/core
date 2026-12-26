<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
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

/**
 * The literals of a property with many values, or of many nodes.
 *
 * @template TValue of string|int|float|bool|\DateTimeInterface|Node
 * @template TMember of LiteralExpression<TValue>
 */
final class LiteralSet implements Operand, Selectable
{
    use ExplainsMistakes;
    use SharesNodes;

    /** @internal */
    public function __construct(
        private Path $path,
        private readonly LiteralType $type,
    ) {}

    /**
     * Whether one of them is the given value.
     *
     * @param TValue|\BackedEnum|Operand $value
     */
    public function equals(string|int|float|bool|\DateTimeInterface|\BackedEnum|NodeReference|Operand|null $value): BooleanExpression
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
