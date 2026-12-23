<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Json\JsonWriter;
use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Contract;
use Linked\Tests\Fixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** The shapes of the fixtures, and those the library brings, are the shapes of the contract. */
final class ShapesTest extends TestCase
{
    /**
     * @param list<class-string<Shape>> $fixtures
     * @param array<mixed>              $expected
     * @param list<string>              $labels
     */
    #[Test]
    #[DataProvider('shapes')]
    public function the_metadata_is_the_same(array $fixtures, string $iri, array $expected, array $labels): void
    {
        $shape = Shapes::with($fixtures, static fn() => Shapes::byIri($iri));

        self::assertSame(self::sorted($expected), self::sorted($shape->toArray()));
        self::assertSame($labels, $shape->labels(), 'The order of the properties decides what selectAll() writes.');
    }

    /** @return iterable<string, array{list<class-string<Shape>>, string, array<mixed>, list<string>}> */
    public static function shapes(): iterable
    {
        // The first file has a fixture with the IRI of the built-in PathNode of the second.
        foreach (['shapes.json' => Fixtures::DSL, 'shapes-layer.json' => [...Fixtures::SHAPES, Fixtures\FieldNotes\Clash::class]] as $file => $fixtures) {
            /** @var array{shapes: list<array{id: string, labels: list<string>}>} $data */
            $data = Contract::read($file);
            foreach ($data['shapes'] as $shape) {
                yield $file . ' ' . $shape['id'] => [$fixtures, $shape['id'], array_diff_key($shape, ['labels' => true, 'ts' => true, 'builtIn' => true]), $shape['labels']];
            }
        }
    }

    /** Metadata has no order of keys; its lists do. */
    private static function sorted(mixed $value): mixed
    {
        if ($value instanceof \DateTimeInterface) {
            return ['@date' => JsonWriter::date($value)];
        }
        if (!\is_array($value)) {
            return $value;
        }
        if (!array_is_list($value)) {
            ksort($value);
        }

        return array_map(self::sorted(...), $value);
    }
}
