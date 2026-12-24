<?php

declare(strict_types=1);

namespace Linked\Text;

/**
 * Text from outside for a message, which may end up in a log or on a terminal.
 *
 * @internal
 */
final class Printable
{
    /** Without control characters, line breaks and marks that turn the direction of the text around. */
    public static function of(string $text): string
    {
        return (string) preg_replace('/(?:[\x00-\x1F\x7F]|\xC2[\x80-\x9F]|\xE2\x80[\x8E\x8F\xA8-\xAE]|\xE2\x81[\xA6-\xA9])+/', ' ', $text);
    }
}
