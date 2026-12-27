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
    /** @var array<array-key, mixed> */
    public array $data;

    /**
     * @internal
     *
     * @param class-string<TShape>    $shape
     * @param array<array-key, mixed> $data
     */
    public function __construct(
        public string $shape,
        array $data,
    ) {
        $this->data = self::fixed($data);
    }

    /**
     * The data as it is now: what is changed afterwards, a date or a reference, does not change the node.
     *
     * @param array<array-key, mixed> $data
     *
     * @return array<array-key, mixed>
     */
    private static function fixed(array $data): array
    {
        return array_map(static fn(mixed $value) => match (true) {
            \is_array($value) => self::fixed($value),
            $value instanceof \DateTimeInterface => \DateTimeImmutable::createFromInterface($value),
            default => $value,
        }, $data);
    }
}
