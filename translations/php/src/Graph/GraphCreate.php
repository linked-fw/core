<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Dataset;
use Linked\Json\JsonObject;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Query\Create;
use Linked\Query\Validator;
use Linked\Result\GraphResult;
use Linked\Transaction;

/**
 * Makes a graph and its record: `OntologyGraph::create(['id' => 'https://…', 'package' => '…'])`.
 *
 * @template TShape of NamedGraph
 *
 * @extends Create<TShape, GraphResult>
 */
final class GraphCreate extends Create
{
    use WholeGraph;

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

    /** The answer: what became of the graph. */
    public function exec(Dataset|Transaction|null $to = null): GraphResult
    {
        return GraphResult::of($this->send($to));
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
