<?php

declare(strict_types=1);

namespace Linked\Model;

/** The next condition of a {@see Chain}. */
final readonly class Link
{
    /** @param 'and'|'or' $operator */
    public function __construct(
        public string $operator,
        public Condition $condition,
    ) {}
}
