<?php

declare(strict_types=1);

namespace Linked;

/**
 * A node described inside the data of a mutation, with the shape it has; made with `Dog::node([…])`.
 *
 * A plain array will do where the property itself says the shape.
 *
 * @template-covariant TShape of Shape
 */
final readonly class NodeDescription
{
    /**
     * @internal
     *
     * @param class-string<TShape>    $shape
     * @param array<array-key, mixed> $data
     */
    public function __construct(
        public string $shape,
        public array $data,
    ) {}
}
