<?php

declare(strict_types=1);

namespace Linked\Model;

/** The name that the node or value at one segment of a path shares with that at the end of others. */
final readonly class SharedName
{
    /** @param int $index the number of the segment, from 0 */
    public function __construct(
        public string $name,
        public int $index,
    ) {}
}
