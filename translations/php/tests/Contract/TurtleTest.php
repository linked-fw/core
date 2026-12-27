<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Exception\TurtleException;
use Linked\Ontology\PackageData;
use Linked\Tests\Contract;
use Linked\Tests\Ontologies;
use Linked\Text\Turtle;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * Turtle files as N-Triples.
 *
 * @phpstan-type TurtleCase array{id: string, files: list<string>, hash: string, nTriples?: string, refused?: true}
 */
final class TurtleTest extends TestCase
{
    /** What the contract has as a refusal that a library may choose. */
    private const REFUSED_HERE = ['turtle.other/graph' => 'A graph in braces is TriG and not Turtle. Core leaves it out; here nothing is left out without a word.'];

    /** @param TurtleCase $case */
    #[Test]
    #[DataProvider('cases')]
    public function it_is_read_as_core_reads_it(array $case): void
    {
        if (isset($case['refused']) || isset(self::REFUSED_HERE[$case['id']])) {
            $this->expectException(TurtleException::class);
        }
        $read = array_map(Turtle::read(...), $case['files']);
        self::assertSame($case['nTriples'] ?? null, Turtle::toNTriples($read));

        $names = array_map(static fn(int $i) => "../data/$i.ttl", array_keys($case['files']));
        $data = Ontologies::with([['acme/things', 'things', 'https://acme.example/', array_combine($names, $case['files'])]], PackageData::ofAll(...));
        self::assertSame($case['hash'], $data['acme/things']?->hash);
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function cases(): iterable
    {
        return Contract::provide('turtle');
    }
}
