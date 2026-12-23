<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Query\Update;

/**
 * Changes the record of a graph, its triples, or both.
 *
 * @template TShape of NamedGraph
 *
 * @extends Update<TShape>
 */
final class GraphUpdate extends Update
{
    /** @var array<string, mixed> */
    private array $change = [];

    /** Other triples instead of those in the graph. */
    public function replaceContent(Content $content, ?string $contentHash = null): static
    {
        return $this->withChange(['content' => $content->toObject(), 'contentHash' => $contentHash]);
    }

    /** Some triples more, some less. */
    public function patchContent(?Content $insert = null, ?Content $delete = null, ?string $contentHash = null): static
    {
        return $this->withChange([
            'patch' => JsonObject::ofPresent(['insert' => $insert?->toObject(), 'delete' => $delete?->toObject()]),
            'contentHash' => $contentHash,
        ]);
    }

    public function forAll(): never
    {
        self::refuse();
    }

    public function where(\Closure|string $condition, mixed ...$comparison): never
    {
        self::refuse();
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return GraphEnvelope::write(
            isset($this->change['content']) ? 'graph_replace' : 'graph_patch',
            $this->target,
            $this->shape,
            ['record' => $this->data === null ? null : GraphEnvelope::record($this->data), ...$this->change],
        );
    }

    /** @param array<string, mixed> $change */
    private function withChange(array $change): static
    {
        $next = clone $this;
        $next->change = $change;

        return $next;
    }

    private static function refuse(): never
    {
        throw new QueryException('Graphs are changed one at a time: ->for($graph).');
    }
}
