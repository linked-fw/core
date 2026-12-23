<?php

declare(strict_types=1);

namespace Linked\Model;

/** Conditions of which the first is a quantifier, joined from the left. */
final readonly class Chain implements Condition
{
    /** @param non-empty-list<Link> $links */
    public function __construct(
        public Quantifier $first,
        public array $links,
    ) {}
}
