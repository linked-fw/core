<?php

declare(strict_types=1);

namespace Linked\Model;

/** A node known by a name where the query runs, or one of its properties. */
final readonly class ContextId implements Value
{
    /**
     * @param string|null $label the property read off it
     * @param string|null $id    the node it was when the query got it; null when it had no value
     */
    public function __construct(
        public string $name,
        public ?string $label = null,
        public ?string $id = null,
    ) {}
}
