<?php

declare(strict_types=1);

namespace Linked\Model;

/** Conditions of which the first is a quantifier, joined from the left. */
final readonly class Chain implements Condition
{
    /** @param non-empty-list<Link> $links */
    private function __construct(
        public Quantifier $first,
        public array $links,
        public int $depth,
    ) {}

    public static function of(Quantifier $first, Link $link): self
    {
        return new self($first, [$link], Depth::above($first, $link->condition));
    }

    public function to(Link $link): self
    {
        return new self($this->first, [...$this->links, $link], Depth::above($this, $link->condition));
    }

    /** @param \Closure(Link): Link $change */
    public function with(Quantifier $first, \Closure $change): self
    {
        return new self($first, array_map($change, $this->links), Depth::checked($this->depth + 1));
    }
}
