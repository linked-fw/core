<?php

declare(strict_types=1);

namespace Linked\Result;

/**
 * What an update answers of a property that values were added to or removed from: those it was given.
 *
 * Which values the node has now, only a new read tells.
 */
final readonly class Change
{
    /**
     * @internal
     *
     * @param list<mixed> $added
     * @param list<mixed> $removed
     */
    public function __construct(
        public array $added,
        public array $removed,
    ) {}
}
