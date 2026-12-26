<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Dataset;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Node;
use Linked\NodeReference;
use Linked\Query\ContextNode;
use Linked\Query\Update;
use Linked\Result\GraphResult;
use Linked\Shape;
use Linked\Transaction;

/**
 * Changes the record of a graph, its triples, or both.
 *
 * @template TShape of NamedGraph
 *
 * @extends Update<TShape, GraphResult>
 */
final class GraphUpdate extends Update
{
    use WholeGraph;

    /** @var array<string, mixed> */
    private array $change = [];

    /** @param NodeReference|ContextNode<covariant Shape>|string $node the graph; a string is its name exactly as given */
    public function for(NodeReference|ContextNode|string $node): static
    {
        return parent::for(\is_string($node) ? new Node($node) : $node);
    }

    /** Other triples instead of those in the graph. */
    public function replaceContent(Content $content, ?string $contentHash = null): static
    {
        return $this->withChange(['content' => $content->toObject(), 'contentHash' => $contentHash]);
    }

    /**
     * Some triples more, some less.
     *
     * @param array{insert?: Content, delete?: Content} $patch at least one; they are written in the order given
     */
    public function patchContent(array $patch, ?string $contentHash = null): static
    {
        if ($patch === []) {
            throw new QueryException('patchContent() needs what to insert, what to delete, or both.');
        }
        foreach ($patch as $name => $content) {
            // @phpstan-ignore booleanOr.alwaysFalse, function.alreadyNarrowedType, instanceof.alwaysTrue (for who does not analyse)
            if (!\in_array($name, ['insert', 'delete'], true) || !$content instanceof Content) {
                throw new QueryException('patchContent() takes [\'insert\' => Content::turtle(…), \'delete\' => Content::turtle(…)], or one of the two.');
            }
        }

        return $this->withChange([
            'patch' => new JsonObject(array_map(static fn(Content $content) => $content->toObject(), $patch)),
            'contentHash' => $contentHash,
        ]);
    }

    public function forAll(mixed ...$nodes): never
    {
        self::refuse();
    }

    public function where(\Closure $condition): never
    {
        self::refuse();
    }

    /** The answer: what became of the graph. */
    public function exec(Dataset|Transaction|null $to = null): GraphResult
    {
        return GraphResult::of($this->send($to));
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        $this->refuseMistake();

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
