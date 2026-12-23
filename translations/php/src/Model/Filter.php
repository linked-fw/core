<?php

declare(strict_types=1);

namespace Linked\Model;

/** A condition on the values at one segment of a path. */
final readonly class Filter
{
    /** @param int $index the number of the segment, from 0 */
    public function __construct(
        public int $index,
        public Condition $condition,
    ) {}
}
