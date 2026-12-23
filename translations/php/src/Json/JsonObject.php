<?php

declare(strict_types=1);

namespace Linked\Json;

/**
 * A JSON object. A PHP array is always written as a JSON list, so that an empty one is never in doubt.
 *
 * @internal
 */
final readonly class JsonObject
{
    /** @param array<array-key, mixed> $members in the order they are written */
    public function __construct(public array $members) {}

    /** @param array<string, mixed> $members those that are null are left out */
    public static function ofPresent(array $members): self
    {
        return new self(array_filter($members, static fn(mixed $value) => $value !== null));
    }

    /**
     * Members in the order JavaScript keeps them: names that are whole numbers first, by their value.
     *
     * @template T
     *
     * @param array<array-key, T> $members
     *
     * @return array<array-key, T>
     */
    public static function inOrder(array $members): array
    {
        $indexes = array_filter($members, static fn(int|string $name) => \is_int($name) && $name >= 0 && $name < 0xFFFFFFFF, \ARRAY_FILTER_USE_KEY);
        ksort($indexes);

        return $indexes + $members;
    }
}
