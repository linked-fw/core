<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;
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
        $now = $this->selection;

        return new self($this->path, new Selection($now->shape, $now->fields, $limit, $now->offset, $now->orderBy));
    }

    /** @return self<TShape> */
    public function offset(int $offset): self
    {
        $now = $this->selection;

        return new self($this->path, new Selection($now->shape, $now->fields, $now->limit, $offset, $now->orderBy));
    }

    /**
     * Sorts the nodes by their own properties. Replaces an earlier order.
     *
     * @param \Closure(One<TShape>): mixed|string|list<string> $properties
     *
     * @return self<TShape>
     */
    public function orderBy(\Closure|string|array $properties, string $direction = 'ASC'): self
    {
        $now = $this->selection;
        $direction = Direction::of($direction);
        $keys = [];
        foreach (Fields::sortKeys($properties, $now->shape) as $key) {
            $property = $key instanceof Path ? $key->last() : null;
            if ($property === null) {
                throw new QueryException('orderBy() on a sub-select sorts by properties of its nodes, not by computed values or the node itself.');
            }
            $keys[] = [$property->label, $direction];
        }

        return new self($this->path, new Selection($now->shape, $now->fields, $now->limit, $now->offset, $keys));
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
