<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Scope;
use Linked\Model\Selection;
use Linked\Shape;

/**
 * What is selected of the nodes of a relation, and which of them.
 *
 * @template TShape of Shape
 */
final class SubSelect implements Selectable
{
    use ExplainsMistakes;

    /**
     * @internal
     *
     * @param Selection<TShape> $selection
     */
    public function __construct(
        private readonly Path $path,
        private readonly Selection $selection,
    ) {}

    /** @return self<TShape> */
    public function limit(int $limit): self
    {
        return new self($this->path, $this->selection->with(limit: Values::amount($limit, 'limit()')));
    }

    /** @return self<TShape> */
    public function offset(int $offset): self
    {
        return new self($this->path, $this->selection->with(offset: Values::amount($offset, 'offset()')));
    }

    /**
     * Sorts the nodes by their own properties. Replaces an earlier order.
     *
     * @param \Closure(One<TShape>): mixed $properties
     *
     * @return self<TShape>
     */
    public function orderBy(\Closure $properties, string $direction = 'ASC'): self
    {
        $direction = Direction::of($direction);
        $keys = [];
        $scope = new Scope();
        foreach (Fields::sortKeys(Callbacks::run($properties, new One(new Path(scope: $scope), $this->selection->shape))) as $key) {
            if (!$key instanceof Path || $key->scope !== $scope || \count($key->segments) !== 1 || $key->filter !== null) {
                throw new QueryException('orderBy() on a sub-select sorts by properties of its own nodes: not by those of nodes further on or around it, a filtered one, a computed value or the node itself.');
            }
            $keys[] = [$key->segments[0]->label, $direction];
        }

        return new self($this->path, $this->selection->with(orderBy: $keys));
    }

    /** @internal */
    public function toField(): Field
    {
        return new PathField($this->path, selection: $this->selection);
    }

    public function __get(string $name): never
    {
        throw new QueryException(\sprintf('A sub-select has no property "%s". Read it inside: ->select(fn ($f) => $f->%s).', $name, $name));
    }

    protected function describe(): string
    {
        return \sprintf('the sub-select on %s', $this->path->last()?->describe() ?? $this->selection->shape->name);
    }
}
