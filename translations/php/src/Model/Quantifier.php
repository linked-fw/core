<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\NodeShape;

/**
 * Some value of a path meets a condition; negated, none does.
 *
 * "Every value meets it" is "none does not".
 */
final readonly class Quantifier implements Condition
{
    public int $depth;

    /**
     * @param NodeShape $member the shape the condition takes the values for
     */
    public function __construct(
        public Path $path,
        public NodeShape $member,
        public Condition $condition,
        public bool $negated = false,
    ) {
        $this->depth = Depth::above($path, $condition);
    }

    public function not(): self
    {
        return new self($this->path, $this->member, $this->condition, !$this->negated);
    }
}
