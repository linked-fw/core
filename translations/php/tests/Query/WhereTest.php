<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\QueryException;
use Linked\Node;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Select;
use Linked\Query\Update;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Every where() adds a condition, and a change is for given nodes or for those that meet a condition. */
final class WhereTest extends TestCase
{
    /** @param \Closure(): (Select<Person>|Update<Person>|Delete<Person>) $start */
    #[Test]
    #[DataProvider('starts')]
    public function a_second_where_adds(\Closure $start): void
    {
        $first = $start()->where(fn($p) => $p->name->equals('Moa'));
        $both = $first->where(static fn($p) => $p->hobby->equals('Chess')->or($p->hobby->equals('Go')));
        $atOnce = $start()->where(static fn($p) => $p->name->equals('Moa')->and($p->hobby->equals('Chess')->or($p->hobby->equals('Go'))));

        self::assertSame($atOnce->toJson(), $both->toJson());
        self::assertStringContainsString('"Moa"', $both->toJson());
        self::assertStringNotContainsString('Chess', $first->toJson(), 'A query does not change.');
    }

    /** @param \Closure(): (Select<Person>|Update<Person>|Delete<Person>) $start */
    #[Test]
    #[DataProvider('starts')]
    public function a_condition_on_related_nodes_adds_in_either_order(\Closure $start): void
    {
        $atOnce = $start()->where(static fn($p) => $p->friends->some(static fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Moa')))->toJson();

        self::assertSame($atOnce, $start()->where(static fn($p) => $p->friends->some(static fn($f) => $f->name->equals('Jinx')))->where(fn($p) => $p->name->equals('Moa'))->toJson());
        self::assertSame($atOnce, $start()->where(fn($p) => $p->name->equals('Moa'))->where(static fn($p) => $p->friends->some(static fn($f) => $f->name->equals('Jinx')))->toJson());
    }

    /** @return iterable<string, array{\Closure(): (Select<Person>|Update<Person>|Delete<Person>)}> */
    public static function starts(): iterable
    {
        yield 'select' => [static fn() => Person::select(fn($p) => $p->name)];
        yield 'update' => [static fn() => Person::update(['hobby' => 'Go'])];
        yield 'delete' => [static fn() => Delete::of(Person::class)];
    }

    /** @param \Closure(): Query $query */
    #[Test]
    #[DataProvider('bothWays')]
    public function a_change_has_a_target_or_a_filter(\Closure $query): void
    {
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('not both');
        $query();
    }

    /** @return iterable<string, array{\Closure(): Query}> */
    public static function bothWays(): iterable
    {
        $update = Person::update(['hobby' => 'Go']);
        $delete = Delete::of(Person::class);
        yield 'update for, where' => [static fn() => $update->for('ex:p1')->where(fn($p) => $p->name->equals('Moa'))];
        yield 'update where, for' => [static fn() => $update->where(fn($p) => $p->name->equals('Moa'))->for('ex:p1')];
        yield 'update forAll, where' => [static fn() => $update->forAll()->where(fn($p) => $p->name->equals('Moa'))];
        yield 'update where, forAll' => [static fn() => $update->where(fn($p) => $p->name->equals('Moa'))->forAll()];
        yield 'delete nodes, where' => [static fn() => $delete->nodes('ex:p1')->where(fn($p) => $p->name->equals('Moa'))];
        yield 'delete where, nodes' => [static fn() => $delete->where(fn($p) => $p->name->equals('Moa'))->nodes('ex:p1')];
        yield 'delete all, where' => [static fn() => $delete->all()->where(fn($p) => $p->name->equals('Moa'))];
        yield 'delete where, all' => [static fn() => $delete->where(fn($p) => $p->name->equals('Moa'))->all()];
        yield 'deleteWhere, nodes' => [static fn() => Person::deleteWhere(fn($p) => $p->name->equals('Moa'))->nodes(new Node('urn:p1'))];
    }
}
