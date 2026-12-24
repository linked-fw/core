<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\QueryException;
use Linked\Query\Query;
use Linked\Query\Select;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Queries that are taken for their answer, and those whose answer would be to another question. */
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

    /** @return iterable<string, array{Select<Person>, string}> */
    public static function unsaid(): iterable
    {
        yield 'the outer node, in a quantifier' => [Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->bestFriend->name))), 'bestFriend.name'];
        yield 'behind another condition' => [Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->equals('Chess')->or($p->friends->none(fn($f) => $f->name->equals($p->name))->not())), '"name"'];
        yield 'two levels down' => [Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->friends->some(fn($g) => $g->name->equals($f->name)))), '"name"'];
        yield 'in what is left out' => [Person::select(fn($p) => $p->name)->minus(fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->name))), '"name"'];
        yield 'a count of some' => [Person::select(fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->size()), '"friends"'];
        yield 'with a name, in a selection' => [Person::select(fn($p) => $p->friends->select(fn($f) => ['n' => $f->friends->where(fn($g) => $g->hobby->equals('Chess'))->size()])), '"friends"'];
    }

    /** @param Select<Person> $query */
    #[Test]
    #[DataProvider('unsaid')]
    public function what_the_json_does_not_say_is_not_sent(Select $query, string $names): void
    {
        // Core writes it, so the text is there; an answer to it would be wrong.
        self::assertNotSame('', $query->toJson());
        $dataset = new RecordingDataset();
        try {
            $query->exec($dataset);
            self::fail('It was sent.');
        } catch (QueryException $error) {
            self::assertStringContainsString($names, $error->getMessage());
            self::assertStringContainsString('was not sent', $error->getMessage());
        }
        self::assertSame([], $dataset->sent);
    }

    #[Test]
    public function nor_is_it_counted(): void
    {
        $query = Person::select(fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->size());
        $dataset = new RecordingDataset('3');
        // What is selected does not matter for a count.
        self::assertSame(3, $query->count($dataset));

        $this->expectException(QueryException::class);
        $query->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals($p->name)))->count($dataset);
    }

    #[Test]
    public function the_outer_node_has_no_place_in_what_is_asked_of_related_nodes(): void
    {
        foreach ([
            static fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals($p->name))),
            static fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->friends->some(fn($g) => $g->name->equals($f->name)))),
            static fn() => Person::select(fn($p) => $p->friends->select(fn($f) => $p->name)),
            static fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $p->bestFriend->select(fn($b) => $b->name)])),
            static fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['x' => $f->name->concat($p->name)])),
            static fn() => Person::select(fn($p) => $p->friends->select(fn($f) => $f->friends->select(fn($g) => $f->name))),
            static fn() => Person::select(fn($p) => $p->friends->select(fn($f) => $f->name)->orderBy(fn($f) => $p->name)),
        ] as $number => $build) {
            try {
                $build();
                self::fail("Number $number was made.");
            } catch (QueryException $error) {
                self::assertStringContainsString('of the node outside it', $error->getMessage());
            }
        }
    }
}
