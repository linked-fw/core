<?php

declare(strict_types=1);

namespace Linked\Model;

/** The values a mutation gives a property, all at once. */
final readonly class ListValue
{
    /** @param list<Value|NodeData> $items */
    public function __construct(public array $items) {}
}
