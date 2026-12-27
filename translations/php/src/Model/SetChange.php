<?php

declare(strict_types=1);

namespace Linked\Model;

/** What a mutation adds to the values of a property, and what it takes away. */
final readonly class SetChange
{
    /**
     * @param list<Value|NodeData>|null   $add
     * @param list<NodeId|ContextId>|null $remove
     */
    public function __construct(
        public ?array $add,
        public ?array $remove,
    ) {}
}
