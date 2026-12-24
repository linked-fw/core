<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\QueryException;
use Linked\Exception\UnresolvedContextException;
use Linked\Node;
use Linked\Query\Condition;
use Linked\Query\ContextNode;
use Linked\Query\Expr;
use Linked\Query\Query;
use Linked\Query\QueryContext;
use Linked\Query\Upsert;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\After;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** What a query keeps of a context: the node it was at the call, or its name. */
final class ContextTest extends TestCase
{
    #[After]
    protected function forget(): void
    {
        QueryContext::clear();
    }

    /** @param \Closure(ContextNode<Person>): Query $write */
    #[Test]
    #[DataProvider('places')]
    public function a_query_does_not_follow_the_context(\Closure $write, string $known, ?string $unknown): void
    {
        QueryContext::set('user', new Node('urn:first'));
        $query = $write(QueryContext::get('user', Person::class));
        QueryContext::set('user', new Node('urn:second'));
        self::assertStringContainsString($known, $query->toJson());
        QueryContext::clear();
        self::assertStringContainsString($known, $query->toJson());

        if ($unknown === null) {
            $this->expectException(UnresolvedContextException::class);
            $write(QueryContext::get('user', Person::class))->toJson();
        }
        $query = $write(QueryContext::get('user', Person::class));
        QueryContext::set('user', new Node('urn:first'));
        self::assertStringContainsString((string) $unknown, $query->toJson());
    }

    /** @return iterable<string, array{\Closure(ContextNode<Person>): Query, string, ?string}> with a value, and without; null is refused */
    public static function places(): iterable
    {
        $name = '{"@ctx":"user"}';
        $select = Person::select(fn($p) => $p->name);
        $update = Person::update(['hobby' => 'Go']);
        yield 'select for' => [static fn(ContextNode $user) => $select->for($user), '"subject":"urn:first"', '"subject":' . $name];
        yield 'select forAll' => [static fn(ContextNode $user) => $select->forAll([$user]), '"subjects":["urn:first"]', null];
        yield 'update for' => [static fn(ContextNode $user) => $update->for($user), '"targetId":"urn:first"', '"targetId":' . $name];
        yield 'upsert' => [static fn(ContextNode $user) => Upsert::of(Person::class)->set(['hobby' => 'Go'])->for($user), '"targetId":"urn:first"', '"targetId":' . $name];
        yield 'delete' => [static fn(ContextNode $user) => Person::delete($user), '"ids":[' . $name . ']', '"ids":[' . $name . ']'];
        yield 'data' => [static fn(ContextNode $user) => Person::create(['bestFriend' => $user]), '"bestFriend":' . $name, '"bestFriend":' . $name];
        yield 'condition' => [static fn(ContextNode $user) => $select->where(fn($p) => $p->bestFriend->equals($user)), '{"bestFriend":' . $name . '}', '{"bestFriend":' . $name . '}'];
        yield 'its property' => [static fn(ContextNode $user) => $select->where(fn($p) => $p->name->equals(QueryContext::get('user', Person::class)->name)), '{"name":{"@ctx":"user","@path":"name"}}', '{"name":{"@ctx":"user","@path":"name"}}'];
        yield 'argument' => [static fn(ContextNode $user) => Person::select(static fn($p) => ['x' => Expr::concat($user, 'x')]), '["CONCAT",{"@id":"urn:first"},"x"]', '["CONCAT",' . $name . ',"x"]'];
    }

    #[Test]
    public function what_is_removed_is_the_node_when_the_query_is_sent(): void
    {
        $query = Person::update(['friends' => ['remove' => [QueryContext::get('user')]]])->for('ex:p');
        foreach (['urn:first', 'urn:second'] as $id) {
            QueryContext::set('user', new Node($id));
            self::assertStringContainsString('"@remove":["' . $id . '"]', $query->toJson());
        }

        QueryContext::clear();
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('the context "user" has no value');
        $query->toJson();
    }

    #[Test]
    public function a_context_read_before_it_had_a_node_stays_a_name_where_it_can(): void
    {
        $user = QueryContext::get('user');
        QueryContext::set('user', new Node('urn:first'));

        self::assertStringContainsString('"subject":{"@ctx":"user"}', Person::select(fn($p) => $p->name)->for($user)->toJson());
        self::assertStringContainsString('"subjects":["urn:first"]', Person::select(fn($p) => $p->name)->forAll([$user])->toJson());
    }

    #[Test]
    public function the_context_can_be_compared_itself(): void
    {
        $where = static fn(Condition $condition) => strstr(Person::select(fn($p) => $p->name)->where(static fn($p) => $condition)->toJson(), '"where"');
        QueryContext::set('user', 'urn:first', Person::class);
        $user = QueryContext::get('user', Person::class);

        self::assertSame('"where":["=",{"@ctx":"user"},{"@ctx":"user","@path":"bestFriend"}]}', $where($user->equals($user->bestFriend)));
        self::assertSame('"where":["in",{"@ctx":"user"},{"@id":"urn:a"}]}', $where($user->oneOf([new Node('urn:a')])));
        self::assertSame('"where":["BOUND",{"@ctx":"user"}]}', $where($user->isDefined()));
        self::assertSame('"where":["=",{"@ctx":"user","@path":"bestFriend"},{"@id":"urn:a"}]}', $where($user->bestFriend->equals(new Node('urn:a'))));
        self::assertSame('"where":["=",["count",{"@ctx":"user","@path":"nickNames"}],2]}', $where($user->nickNames->size()->equals(2)));
        self::assertSame('"where":[">",["count",{"@ctx":"user","@path":"friends"}],1]}', $where($user->friends->size()->gt(1)));
        self::assertSame('"where":["=",["count",{"@path":"friends"}],["count",{"@ctx":"user","@path":"friends"}]]}', strstr(Person::select(fn($p) => $p->name)->where(static fn($p) => $p->friends->size()->equals($user->friends->size()))->toJson(), '"where"'));
        self::assertSame('"where":["=",{"@ctx":"user","@path":"nickNames"},"Mo"]}', $where($user->nickNames->equals('Mo')));
    }

    #[Test]
    public function contexts_can_last_for_one_function(): void
    {
        QueryContext::set('user', 'urn:outer');
        $inside = QueryContext::with(
            'user',
            'urn:inner',
            Person::class,
            static fn() => QueryContext::with('team', 'urn:team', null, static fn() => [QueryContext::idOf('user'), QueryContext::idOf('team'), QueryContext::get('user')->toShape()?->class]),
        );

        self::assertSame(['urn:inner', 'urn:team', Person::class], $inside);
        self::assertSame('urn:outer', QueryContext::idOf('user'));
        self::assertNull(QueryContext::idOf('team'));
    }

    #[Test]
    public function what_was_before_comes_back_after_an_exception(): void
    {
        $this->expectException(\DomainException::class);
        try {
            QueryContext::with('user', 'urn:inner', null, static function (): void {
                throw new \DomainException();
            });
        } finally {
            self::assertNull(QueryContext::idOf('user'));
        }
    }

    #[Test]
    public function a_property_is_read_as_the_shape_that_was_named(): void
    {
        $user = QueryContext::get('user', Person::class);

        self::assertStringEndsWith('"where":{"title":{"@ctx":"user","@path":"as(Person).name"}}}', Article::select(fn($a) => $a->title)->where(static fn($a) => $a->title->equals($user->name))->toJson());
        self::assertStringContainsString('"fields":[{"value":{"@ctx":"user","@path":"name"}}]', Person::select(static fn($p) => $user->name)->toJson());
        self::assertStringContainsString('"fields":[{"value":{"@ctx":"user"},"customKey":"me"}]', Person::select(static fn($p) => ['me' => $user])->toJson());
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('say what it is');
        // @phpstan-ignore property.notFound (what PHP says to those who do not analyse)
        QueryContext::get('user')->name;
    }
}
