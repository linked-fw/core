<?php

declare(strict_types=1);

namespace Linked\Model;

/** An operator, function or aggregate with what it works on, by its name on the wire. */
final readonly class Operation implements Value
{
    public int $depth;

    /** @param list<Value> $arguments */
    public function __construct(
        public string $name,
        public array $arguments = [],
    ) {
        $this->depth = Depth::above(...$arguments);
    }
}
