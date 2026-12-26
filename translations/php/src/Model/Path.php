<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;

/** The way from the subject to a value. No segments: the subject itself. */
final readonly class Path implements Value
{
    public int $depth;

    /**
     * @param list<PropertyShape> $segments
     * @param Scope|null          $scope    whose node it starts at; null is the innermost where it is written
     */
    public function __construct(
        public array $segments = [],
        public ?Filter $filter = null,
        public ?Scope $scope = null,
        public ?SharedName $shared = null,
    ) {
        $this->depth = $filter === null ? 0 : Depth::above($filter->condition);
    }

    public function to(PropertyShape $property): self
    {
        return new self([...$this->segments, $property], $this->filter, $this->scope, $this->shared);
    }

    /** The same path, keeping only the values that meet a condition at its last segment. */
    public function filtered(Condition $condition, Scope $scope, ?NodeShape $member = null): self
    {
        return new self($this->segments, new Filter(\count($this->segments) - 1, $condition, $scope, $member), $this->scope, $this->shared);
    }

    /** The same path; the paths of a selection whose ends have one name end at the same node. */
    public function endingAs(string $name): self
    {
        return new self($this->segments, $this->filter, $this->scope, new SharedName($name, \count($this->segments) - 1));
    }

    /** Whether it ends where its shared name stands, rather than further on. */
    public function endsShared(): bool
    {
        return $this->shared?->index === \count($this->segments) - 1;
    }

    /** The same path, to go on from: nodes that were filtered right before are now read as that shape. */
    public function readAs(NodeShape $shape): self
    {
        return $this->filter?->index === \count($this->segments) - 1 && $this->filter->member !== null
            ? $this->filtered($this->filter->condition, $this->filter->scope, $shape)
            : $this;
    }

    /** The same path without its filter. */
    public function unfiltered(): self
    {
        return new self($this->segments, scope: $this->scope, shared: $this->shared);
    }

    /** Whether it may lead to more than one value. */
    public function isMany(): bool
    {
        foreach ($this->segments as $segment) {
            if ($segment->isMany()) {
                return true;
            }
        }

        return false;
    }

    public function last(): ?PropertyShape
    {
        return $this->segments[\count($this->segments) - 1] ?? null;
    }

    /** The labels joined by dots. */
    public function labels(): string
    {
        return implode('.', array_map(static fn(PropertyShape $segment) => $segment->label, $this->segments));
    }
}
