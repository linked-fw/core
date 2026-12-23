<?php

declare(strict_types=1);

namespace Linked\Json;

use Linked\Exception\QueryException;

/**
 * Writes JSON the way ECMAScript does: that is what makes the text of a query the same in every language.
 *
 * `json_encode` differs in the numbers (`1.0e+21`), and needs flags and ini settings to be right in the rest.
 *
 * @internal
 */
final class JsonWriter
{
    private const ESCAPES = ['"' => '\"', '\\' => '\\\\', "\x08" => '\b', "\t" => '\t', "\n" => '\n', "\f" => '\f', "\r" => '\r'];

    public static function write(mixed $value): string
    {
        return match (true) {
            $value instanceof JsonObject => self::object($value),
            \is_array($value) => self::list($value),
            \is_string($value) => self::string($value),
            \is_int($value) => self::integer($value),
            \is_float($value) => self::float($value),
            \is_bool($value) => $value ? 'true' : 'false',
            $value === null => 'null',
            default => throw new QueryException(\sprintf('%s cannot be written as JSON.', get_debug_type($value))),
        };
    }

    /** An instant in UTC with milliseconds; what is finer is cut off. */
    public static function date(\DateTimeInterface $date): string
    {
        $utc = \DateTimeImmutable::createFromInterface($date)->setTimezone(new \DateTimeZone('UTC'));
        $year = (int) $utc->format('Y');
        if (abs($year) > 275760) {
            throw new QueryException(\sprintf('The year %d is out of the range of dates (±275760).', $year));
        }
        $years = $year >= 0 && $year <= 9999 ? \sprintf('%04d', $year) : \sprintf('%s%06d', $year < 0 ? '-' : '+', abs($year));

        return $years . $utc->format('-m-d\TH:i:s.v\Z');
    }

    /**
     * With a loop, as all that calls itself for what is nested: a call from `array_map` takes of the stack of
     * the process, which ends at some thousand levels.
     *
     * @param array<mixed> $items
     */
    private static function list(array $items): string
    {
        $texts = [];
        foreach ($items as $item) {
            $texts[] = self::write($item);
        }

        return '[' . implode(',', $texts) . ']';
    }

    private static function object(JsonObject $object): string
    {
        $members = [];
        foreach (JsonObject::inOrder($object->members) as $key => $value) {
            $members[] = self::string((string) $key) . ':' . self::write($value);
        }

        return '{' . implode(',', $members) . '}';
    }

    private static function string(string $value): string
    {
        $escaped = preg_replace_callback(
            '/[\x00-\x1F"\\\\]|\xED[\xA0-\xAF][\x80-\xBF]\xED[\xB0-\xBF][\x80-\xBF]|\xED[\xA0-\xBF][\x80-\xBF]/',
            static fn(array $match) => self::ESCAPES[$match[0]] ?? (\strlen($match[0]) === 1
                ? \sprintf('\u%04x', \ord($match[0]))
                : self::surrogates($match[0])),
            $value,
        );
        if ($escaped === null || preg_match('//u', $escaped) !== 1) {
            throw new QueryException(\sprintf('A string is not valid UTF-8: %s. Convert it first, for example with mb_convert_encoding().', json_encode($value, \JSON_INVALID_UTF8_SUBSTITUTE)));
        }

        return '"' . $escaped . '"';
    }

    /**
     * A surrogate written as three bytes, as some sources of "UTF-8" do: a pair is the character it
     * stands for, a single one has no UTF-8 and is escaped.
     */
    private static function surrogates(string $bytes): string
    {
        $escapes = implode('', array_map(
            static fn(string $unit) => \sprintf('\u%04x', (\ord($unit[1]) & 0x3F) << 6 | \ord($unit[2]) & 0x3F | 0xD000),
            str_split($bytes, 3),
        ));
        $character = json_decode('"' . $escapes . '"');

        return \is_string($character) ? $character : $escapes;
    }

    private static function integer(int $value): string
    {
        if ($value === \PHP_INT_MAX || (int) (float) $value !== $value) {
            throw new QueryException(\sprintf('The integer %d has no exact double, and every JSON number of a query is one. Send it as a string.', $value));
        }

        return self::float((float) $value);
    }

    private static function float(float $value): string
    {
        if (!is_finite($value)) {
            throw new QueryException(\sprintf('%s has no JSON form.', var_export($value, true)));
        }
        if ($value === 0.0) {
            return '0';
        }
        // The shortest digits that read back as the same double, whatever the ini settings and locale.
        [$mantissa, $exponent] = explode('E', \sprintf('%.*H', -1, $value) . 'E0');
        $sign = $value < 0 ? '-' : '';
        [$whole, $fraction] = explode('.', ltrim($mantissa, '-') . '.');
        $digits = ltrim($whole . $fraction, '0');
        // The decimal exponent of the first digit.
        $power = (int) $exponent + \strlen($whole) - 1 - (\strlen($whole . $fraction) - \strlen($digits));
        $digits = rtrim($digits, '0');
        $length = \strlen($digits);

        return $sign . match (true) {
            $power >= 21 || $power <= -7 => $digits[0] . ($length > 1 ? '.' . substr($digits, 1) : '') . 'e' . ($power < 0 ? '-' : '+') . abs($power),
            $power < 0 => '0.' . str_repeat('0', -$power - 1) . $digits,
            $length <= $power + 1 => str_pad($digits, $power + 1, '0'),
            default => substr($digits, 0, $power + 1) . '.' . substr($digits, $power + 1),
        };
    }
}
