<?php

declare(strict_types=1);

namespace Linked\Tests\Json;

use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class JsonWriterTest extends TestCase
{
    #[Test]
    #[DataProvider('values')]
    public function it_writes_what_javascript_writes(mixed $value, string $expected): void
    {
        self::assertSame($expected, JsonWriter::write($value));
    }

    /** @return iterable<string, array{mixed, string}> */
    public static function values(): iterable
    {
        yield 'null' => [null, 'null'];
        yield 'an integral float' => [1.0, '1'];
        yield 'negative zero' => [-0.0, '0'];
        yield 'the largest without an exponent' => [123456789012345680000.0, '123456789012345680000'];
        yield 'the smallest with one' => [1e21, '1e+21'];
        yield 'small' => [0.000001, '0.000001'];
        yield 'smaller' => [1.5e-7, '1.5e-7'];
        yield 'the least double' => [5e-324, '5e-324'];
        yield 'all digits' => [0.1 + 0.2, '0.30000000000000004'];
        yield 'an exact large integer' => [2 ** 60, '1152921504606847000'];
        yield 'a list' => [[1, 'a', true], '[1,"a",true]'];
        yield 'an empty list' => [[], '[]'];
        yield 'an empty object' => [new JsonObject([]), '{}'];
        yield 'keys that look like numbers' => [new JsonObject(['1' => 'a', '0' => 'b']), '{"0":"b","1":"a"}'];
        yield 'text that is left alone' => ['/ < > & \' é 🎻' . "\u{2028}\x7f", '"/ < > & \' é 🎻' . "\u{2028}\x7f" . '"'];
        yield 'text that is escaped' => ["\"\\\n\r\t\x08\f\0\x1f", '"\"\\\\\n\r\t\b\f\u0000\u001f"'];
        yield 'half of a surrogate pair' => ["a\u{d83d}z", '"a\ud83dz"'];
        yield 'both halves apart' => ["\u{d83c}\u{dfbb}", '"🎻"'];
    }

    #[Test]
    #[DataProvider('unwritable')]
    public function it_refuses_what_would_change_on_the_way(mixed $value): void
    {
        $this->expectException(QueryException::class);
        JsonWriter::write($value);
    }

    /** @return iterable<string, array{mixed}> */
    public static function unwritable(): iterable
    {
        yield 'an integer that a double cannot hold' => [\PHP_INT_MAX];
        yield 'bytes that are no text' => ["\xff\xfe"];
        yield 'no number' => [\NAN];
        yield 'infinity' => [\INF];
    }

    #[Test]
    #[DataProvider('dates')]
    public function it_writes_dates_in_utc(string $date, string $expected): void
    {
        self::assertSame($expected, JsonWriter::date(new \DateTimeImmutable($date)));
    }

    /** @return iterable<string, array{string, string}> */
    public static function dates(): iterable
    {
        yield 'an offset' => ['2020-01-01T00:30:00+02:00', '2019-12-31T22:30:00.000Z'];
        yield 'microseconds are cut off' => ['2020-01-01T00:00:00.007999Z', '2020-01-01T00:00:00.007Z'];
        yield 'before the common era' => ['-0044-03-15T00:00:00Z', '-000044-03-15T00:00:00.000Z'];
        yield 'before 1970' => ['1969-12-31T23:59:59.500Z', '1969-12-31T23:59:59.500Z'];
    }
}
