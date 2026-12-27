<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\QueryException;
use Linked\Query\Query;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Queries that are taken for their answer. */
final class UnsentTest extends TestCase
{
    /** @return iterable<string, array{Query}> */
    public static function queries(): iterable
    {
        yield 'select' => [Person::select(fn($p) => $p->name)];
        yield 'one' => [Person::select(fn($p) => $p->name)->one()];
        yield 'groups' => [Person::select(fn($p) => ['n' => $p->hobby])->groupBy('n')];
        yield 'count' => [Person::select()->toCount()];
        yield 'create' => [Person::create(['name' => 'Moa'])];
        yield 'update' => [Person::update(['name' => 'Moa'])->for('urn:p')];
        yield 'delete' => [Person::delete('urn:p')];
    }

    #[Test]
    #[DataProvider('queries')]
    public function a_query_is_not_its_answer(Query $query): void
    {
        foreach ([
            static fn(): mixed => json_encode($query),
            static fn(): mixed => json_encode(['data' => $query]),
            static fn(): mixed => self::read($query, 'name'),
            static fn(): mixed => self::read($query, 'name', 'nobody'),
            static fn(): mixed => iterator_to_array($query),
        ] as $use) {
            try {
                $use();
                self::fail('It passed for an answer.');
            } catch (QueryException $error) {
                self::assertStringContainsString('Send it first: ->exec()', $error->getMessage());
            }
        }
    }

    private static function read(object $target, string $property, ?string $orElse = null): mixed
    {
        return $orElse === null ? $target->{$property} : $target->{$property} ?? $orElse;
    }
}
