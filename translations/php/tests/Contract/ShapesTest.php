<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Shapes;
use Linked\Tests\Contract;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** The shapes of the fixtures, and those the library brings, are the shapes of the contract. */
final class ShapesTest extends TestCase
{
    /**
     * @param array<mixed> $expected
     * @param list<string> $labels
     */
    #[Test]
    #[DataProvider('shapes')]
    public function the_metadata_is_the_same(string $iri, array $expected, array $labels): void
    {
        $shape = Shapes::byIri($iri);

        self::assertSame(self::sorted($expected), self::sorted($shape->toArray()));
        self::assertSame($labels, $shape->labels(), 'The order of the properties decides what selectAll() writes.');
    }

    #[Test]
    public function there_are_no_others(): void
    {
        $registered = array_map(static fn($shape) => $shape->id, array_filter(Shapes::all(), static fn($shape) => !str_contains($shape->class, '\Refused\\')));
        $expected = array_column(self::contract(), 'id');

        self::assertSame([], array_diff($expected, $registered));
        self::assertSame([], array_diff($registered, $expected));
    }

    /** @return iterable<string, array{string, array<mixed>, list<string>}> */
    public static function shapes(): iterable
    {
        foreach (self::contract() as $shape) {
            yield $shape['id'] => [$shape['id'], array_diff_key($shape, ['labels' => true, 'ts' => true, 'builtIn' => true]), $shape['labels']];
        }
    }

    /** @return list<array{id: string, labels: list<string>}> */
    private static function contract(): array
    {
        /** @var array{shapes: list<array{id: string, labels: list<string>}>} $data */
        $data = Contract::read('shapes.json');

        return $data['shapes'];
    }

    /** Metadata has no order of keys; its lists do. */
    private static function sorted(mixed $value): mixed
    {
        if (!\is_array($value)) {
            return $value;
        }
        if (!array_is_list($value)) {
            ksort($value);
        }

        return array_map(self::sorted(...), $value);
    }
}
