<?php

declare(strict_types=1);

namespace Linked\Text;

/**
 * The order of texts by UTF-16 code units, as JavaScript sorts them.
 *
 * It is the order of the UTF-8 bytes, but for one thing: characters from U+10000 on (in UTF-8 from the byte
 * F0) come before U+E000 to U+FFFF (the bytes EE and EF).
 *
 * @internal
 */
final class CodeUnits
{
    public static function compare(string $a, string $b): int
    {
        // Bytes above F4 are in no UTF-8 text, so these two are free to stand for the characters that go last.
        return strcmp(strtr($a, "\xEE\xEF", "\xFE\xFF"), strtr($b, "\xEE\xEF", "\xFE\xFF"));
    }

    /**
     * @param list<string> $texts
     *
     * @return list<string>
     */
    public static function sort(array $texts): array
    {
        usort($texts, self::compare(...));

        return $texts;
    }
}
