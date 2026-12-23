<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Json\JsonObject;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Query\Create;
use Linked\Query\Validator;

/**
 * Makes a graph and its record: `OntologyGraph::create(['id' => 'https://…', 'package' => '…'])`.
 *
 * @template TShape of NamedGraph
 *
 * @extends Create<TShape>
 */
final class GraphCreate extends Create
{
    private ?Content $content = null;
    private ?string $contentHash = null;

    /** What is in the graph from the start. */
    public function withContent(Content $content, ?string $contentHash = null): static
    {
        $next = clone $this;
        $next->content = $content;
        $next->contentHash = $contentHash;

        return $next;
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        $data = $this->requireData();

        return GraphEnvelope::write('graph_create', $data->id === null ? null : new NodeId($data->id), $this->shape, [
            'record' => GraphEnvelope::record($data),
            'content' => $this->content?->toObject(),
            'contentHash' => $this->contentHash,
        ]);
    }

    /** @internal */
    protected function check(NodeData $data): void
    {
        Validator::check($data, isComplete: false);
    }
}
