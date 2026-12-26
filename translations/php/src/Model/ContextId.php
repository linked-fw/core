<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\PropertyShape;

/** A node known by a name where the query runs, or one of its properties. */
final readonly class ContextId implements Value
{
    /**
     * @param PropertyShape|null $property the one read off it
     * @param string|null        $id       the node it was when the query got it; null when it had no value
     */
    public function __construct(
        public string $name,
        public ?PropertyShape $property = null,
        public ?string $id = null,
    ) {}
}
