<?php

declare(strict_types=1);

namespace Linked\Json;

/**
 * Reads the JSON of an answer into arrays, as `json_decode($json, true)` does. An object that would be a list then,
 * `{}` or `{"0": …}`, stays an object, so that it is not taken for one.
 *
 * @internal
 */
final class JsonReader
{
    /** @throws \JsonException */
    public static function read(string $json): mixed
    {
        return self::plain(json_decode($json, flags: \JSON_THROW_ON_ERROR));
    }

    private static function plain(mixed $value): mixed
    {
        if (\is_array($value)) {
            return array_map(self::plain(...), $value);
        }
        if (!$value instanceof \stdClass) {
            return $value;
        }
        $members = array_map(self::plain(...), (array) $value);

        return array_is_list($members) ? (object) $members : $members;
    }
}
