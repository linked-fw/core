<?php

declare(strict_types=1);

namespace Linked\Meta;

/** @internal checks on IRIs */
final class Iri
{
    /** No character that would break out of `<…>`. */
    public static function isSafe(string $iri): bool
    {
        return preg_match('/[\s<>"{}|\\\\^`\x00-\x20]/u', $iri) === 0;
    }

    /** A scheme, a colon, and only safe characters. */
    public static function isAbsolute(string $iri): bool
    {
        return preg_match('/^[A-Za-z][A-Za-z0-9+.-]*:/', $iri) === 1 && self::isSafe($iri);
    }
}
