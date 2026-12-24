<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Exception\ResultException;
use Linked\Node;

/**
 * Reads single values of an answer, and trusts none of them.
 *
 * @internal
 */
final class Values
{
    /** The form that every store of core writes, with or without the time, the fraction and the zone. */
    private const DATE = '/^(\d{4}|[+-]\d{4,6})(-\d\d-(\d\d)(?:T\d\d:\d\d(?::\d\d(?:\.\d{1,9})?)?)?(?:Z|[+-]\d\d:\d\d)?)$/D';

    /** `{"id": "…"}`. */
    public static function node(mixed $value, string $field): Node
    {
        $id = \is_array($value) ? $value['id'] ?? null : null;

        return \is_string($id) && $id !== '' ? new Node($id) : throw self::misfit($value, 'a node', $field);
    }

    /** `{"__dt": "2020-01-02T03:04:05.000Z"}`, as a server writes it, or the text alone. Without a zone it is in UTC. */
    public static function date(mixed $value, string $field): \DateTimeImmutable
    {
        $text = \is_array($value) && \count($value) === 1 ? $value['__dt'] ?? null : $value;
        if (\is_string($text) && preg_match(self::DATE, $text, $match) === 1) {
            [, $year, $rest, $day] = $match;
            try {
                // PHP reads years of four digits only, so it gets one with the same days and the year after that.
                $date = new \DateTimeImmutable(2000 + (400 + (int) $year % 400) % 400 . $rest, new \DateTimeZone('UTC'));
                // It makes 1 March of 30 February.
                if ($date->format('d') === $day) {
                    return $date->setDate((int) $year, (int) $date->format('n'), (int) $day);
                }
            } catch (\Exception) {
            }
        }

        throw self::misfit($value, 'a date', $field);
    }

    public static function misfit(mixed $value, string $expected, string $field): ResultException
    {
        $shown = match (true) {
            \is_string($value) => \strlen($value) > 60 ? 'a text of ' . \strlen($value) . ' bytes' : json_encode($value, \JSON_INVALID_UTF8_SUBSTITUTE | \JSON_UNESCAPED_UNICODE | \JSON_UNESCAPED_SLASHES),
            \is_scalar($value) => var_export($value, true),
            \is_array($value) => array_is_list($value) ? 'a list' : 'an object',
            default => 'null',
        };

        return new ResultException(\sprintf('The answer does not fit the query: "%s" has to be %s, and is %s.', $field, $expected, $shown), $field);
    }
}
