<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\PropertyShape;

/** The way from the subject to a value. No segments: the subject itself. */
final readonly class Path implements Value
{
    /**
     * @param list<PropertyShape> $segments
     * @param bool                $isCast   whether nodes on the way are read as another shape than the property says
     */
    public function __construct(
        public array $segments = [],
        public ?Filter $filter = null,
        public bool $isCast = false,
    ) {}

    public function to(PropertyShape $property): self
    {
        return new self([...$this->segments, $property], $this->filter, $this->isCast);
    }

    /** The same path, keeping only the values that meet a condition at its last segment. */
    public function filtered(Condition $condition): self
    {
        return new self($this->segments, new Filter(\count($this->segments) - 1, $condition), $this->isCast);
    }

    /** The same path, to nodes that are read as another shape. */
    public function cast(): self
    {
        return new self($this->segments, $this->filter, true);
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
