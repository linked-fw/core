<?php

declare(strict_types=1);

namespace Linked\Attribute;

use Linked\NodeReference;
use Linked\Shape;

/**
 * Makes a class that extends {@see Shape} a shape.
 *
 * IRIs are written in full or as a prefixed name (`ex:Person`).
 */
#[\Attribute(\Attribute::TARGET_CLASS)]
final readonly class LinkedShape
{
    /**
     * @param string|NodeReference|null  $targetClass       the class whose instances the shape describes
     * @param string|null                $name              the name in the shape's IRI, when it is not the class name
     * @param string|null                $package           the package the shape belongs to, when its namespace does not tell
     * @param bool                       $dependent         instances exist only as part of what owns them
     * @param bool                       $sharedTargetClass another shape may target the same class
     * @param bool|null                  $closed            instances have no other properties
     * @param list<string|NodeReference> $ignoredProperties what a closed shape allows besides
     */
    public function __construct(
        public string|NodeReference|null $targetClass = null,
        public ?string $name = null,
        public ?string $package = null,
        public ?string $description = null,
        public bool $dependent = false,
        public bool $sharedTargetClass = false,
        public ?bool $closed = null,
        public array $ignoredProperties = [],
    ) {}
}
