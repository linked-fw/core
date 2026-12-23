<?php

declare(strict_types=1);

namespace Linked\Model;

/** A node known by a name where the query runs, or one of its properties. */
final readonly class ContextId implements Value
{
    /** @param string|null $label the property read off it */
    public function __construct(
        public string $name,
        public ?string $label = null,
    ) {}
}
