<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;

/** A node as a mutation describes it. */
final readonly class NodeData
{
    public int $depth;

    /**
     * @param bool                                                                   $namesShape whether the shape is written with it
     * @param list<array{PropertyShape, Value|NodeData|ListValue|SetChange|Cleared}> $values     in the order given
     */
    public function __construct(
        public NodeShape $shape,
        public ?string $id,
        public bool $namesShape,
        public array $values,
    ) {
        $this->depth = Depth::above(...array_column($values, 1));
    }

    public function withId(string $id): self
    {
        return new self($this->shape, $id, $this->namesShape, $this->values);
    }
}
