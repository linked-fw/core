<?php

declare(strict_types=1);

namespace Linked\Tests\Http;

use Linked\Exception\QueryException;
use Linked\Exception\UnresolvedContextException;
use Linked\LinkedStorage;
use Linked\Node;
use Linked\Query\ContextNode;
use Linked\Query\Expr;
use Linked\Query\Query;
use Linked\Query\QueryContext;
use Linked\Query\Upsert;
use Linked\RemoteDataset;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\People\Person;
use Linked\TransactionState;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** A data server does not know the contexts of who asks, so it gets the nodes. */
final class ContextsTest extends TestCase
{
    private Server $server;

    protected function setUp(): void
    {
        $this->server = new Server();
    }

    protected function tearDown(): void
    {
        QueryContext::clear();
        LinkedStorage::reset();
    }

    /** @param \Closure(Node|ContextNode<Person>): Query $write */
    #[Test]
    #[DataProvider('queries')]
    public function the_server_gets_the_query_as_written_with_the_node(\Closure $write, string $answer): void
    {
        $this->server->answer(['status' => 200, 'body' => $answer]);
        // Written before there is a value, so that the query has the name wherever it can.
        $query = $write(QueryContext::get('user', Person::class));
        $json = $query->toJson();
        QueryContext::set('user', 'urn:now');
        $query->exec(new RemoteDataset($this->server->url()));

        $sent = $this->server->requests()[0]['body'];
        self::assertSame('{"args":[' . $write(new Node('urn:now'))->toJson() . ']}', $sent);
        self::assertStringContainsString('urn:now', $sent);
        self::assertSame($json, $query->toJson(), 'The query itself stays as it is.');
    }

    /** @return iterable<string, array{\Closure(Node|ContextNode<Person>): Query, string}> */
    public static function queries(): iterable
    {
        $select = Person::select(fn($p) => $p->name);
        $update = Person::update(['hobby' => 'Go']);
        yield 'select for' => [static fn(Node|ContextNode $user) => $select->for($user), 'null'];
        yield 'select for, after null' => [static fn(Node|ContextNode $user) => $user instanceof Node ? $select->for($user) : $select->for(null)->for($user), 'null'];
        yield 'count for' => [static fn(Node|ContextNode $user) => $select->for($user)->toCount(), '1'];
        yield 'ask for' => [static fn(Node|ContextNode $user) => $select->for($user)->toAsk(), 'true'];
        yield 'condition' => [static fn(Node|ContextNode $user) => $select->where(static fn($p) => $p->bestFriend->equals($user)), '[]'];
        yield 'deep condition' => [static fn(Node|ContextNode $user) => $select->where(fn($p) => $p->friends->some(fn($f) => $f->bestFriend->oneOf([$user, new Node('urn:b')])->and($f->name->equals('@ctx')))->not()), '[]'];
        yield 'condition in a field' => [static fn(Node|ContextNode $user) => Person::select(static fn($p) => $p->friends->where(static fn($p) => $p->bestFriend->equals($user))->select(fn($f) => $f->name)), '[]'];
        yield 'computed field' => [static fn(Node|ContextNode $user) => Person::select(static fn($p) => ['x' => Expr::concat($user, 'x')]), '[]'];
        yield 'minus' => [static fn(Node|ContextNode $user) => $select->minus(static fn($p) => $p->bestFriend->equals($user)), '[]'];
        yield 'data' => [static fn(Node|ContextNode $user) => Person::create(['bestFriend' => $user, 'friends' => [$user]]), '{"id":"urn:a"}'];
        yield 'nested data' => [static fn(Node|ContextNode $user) => Person::create(['bestFriend' => ['name' => 'Moa', 'bestFriend' => $user]]), '{"id":"urn:a"}'];
        yield 'add' => [static fn(Node|ContextNode $user) => Person::update(['friends' => ['add' => [$user]]])->for('urn:a'), '{"id":"urn:a"}'];
        yield 'update for' => [static fn(Node|ContextNode $user) => $update->for($user), '{"id":"urn:now"}'];
        yield 'update where' => [static fn(Node|ContextNode $user) => $update->where(static fn($p) => $p->bestFriend->equals($user)), '{"updated":[],"count":0}'];
        yield 'upsert' => [static fn(Node|ContextNode $user) => Upsert::of(Person::class)->set(['hobby' => 'Go'])->for($user), '{"id":"urn:now"}'];
        yield 'delete' => [static fn(Node|ContextNode $user) => Person::delete([$user, 'urn:b']), '{"deleted":[{"id":"urn:now"}],"count":1}'];
        yield 'delete where' => [static fn(Node|ContextNode $user) => Person::deleteWhere(static fn($p) => $p->bestFriend->equals($user)), '{"deleted":[],"count":0}'];
    }

    #[Test]
    public function each_time_it_is_the_node_of_that_moment(): void
    {
        $this->server->answer(['status' => 200, 'body' => '[]'], ['status' => 200, 'body' => '[]']);
        $dataset = new RemoteDataset($this->server->url());
        $query = Person::select()->where(fn($p) => $p->bestFriend->equals(QueryContext::get('user')));
        foreach (['urn:a', 'urn:b'] as $i => $user) {
            QueryContext::with('user', $user, null, static fn() => $query->exec($dataset));
            self::assertStringContainsString('{"bestFriend":{"@id":"' . $user . '"}}', $this->server->requests()[$i]['body']);
        }
    }

    #[Test]
    public function another_dataset_still_gets_the_name(): void
    {
        QueryContext::set('user', 'urn:a');
        Person::select()->where(fn($p) => $p->bestFriend->equals(QueryContext::get('user')))->exec($dataset = new RecordingDataset('[]'));

        self::assertStringContainsString('{"bestFriend":{"@ctx":"user"}}', $dataset->sent[0]);
    }

    #[Test]
    public function without_a_value_nothing_is_sent(): void
    {
        $dataset = new RemoteDataset($this->server->url());
        $user = QueryContext::get('user');
        $select = Person::select(fn($p) => $p->name)->where(static fn($p) => $p->bestFriend->equals($user));

        self::assertSame([], $select->exec($dataset));
        self::assertNull($select->one()->exec($dataset));
        self::assertNull(Person::select()->for($user)->exec($dataset));
        self::assertSame([], Person::select(static fn($p) => ['name' => $p->name, 'n' => Expr::count()])->where(static fn($p) => $p->bestFriend->equals($user))->groupBy('name')->exec($dataset));
        foreach ([
            // Neither 0 nor false: that would be an answer.
            $select->toCount(),
            $select->toAsk(),
            Person::create(['bestFriend' => $user]),
            Person::update(['hobby' => 'Go'])->for($user),
            Person::update(['friends' => ['remove' => [$user]]])->for('urn:a'),
            Person::delete($user),
            Person::deleteWhere(static fn($p) => $p->bestFriend->equals($user)->not()),
        ] as $query) {
            try {
                $query->exec($dataset);
                self::fail('It was sent: ' . $query::class);
            } catch (UnresolvedContextException $error) {
                self::assertSame('user', $error->contextName);
                self::assertStringContainsString("QueryContext::set('user', …)", $error->getMessage());
            }
        }
        self::assertSame([], $this->server->requests());
    }

    #[Test]
    public function a_property_of_a_context_has_to_be_read_before(): void
    {
        QueryContext::set('user', 'urn:a', Person::class);
        $query = Person::select()->where(fn($p) => $p->name->equals(QueryContext::get('user', Person::class)->name));
        try {
            $query->exec(new RemoteDataset($this->server->url()));
            self::fail('It was sent.');
        } catch (QueryException $error) {
            self::assertStringContainsString('the property "name" of the context "user"', $error->getMessage());
            self::assertStringContainsString('Read the value first', $error->getMessage());
        }
        self::assertSame([], $this->server->requests());
    }

    #[Test]
    public function in_a_transaction_a_query_that_was_not_sent_ends_nothing(): void
    {
        LinkedStorage::setDefaultDataset(new RemoteDataset($this->server->url()));
        $this->server->answer(['status' => 200, 'body' => '{"supports":["transactions"]}'], ['status' => 200, 'body' => '"t-1"'], ['status' => 200, 'body' => '{"id":"urn:a"}'], ['status' => 200, 'body' => 'null']);
        $transaction = LinkedStorage::begin();
        $user = QueryContext::get('user');

        self::assertSame([], Person::select()->where(static fn($p) => $p->bestFriend->equals($user))->exec($transaction));
        self::assertSame(TransactionState::Open, $transaction->state());
        try {
            Person::create(['bestFriend' => $user])->exec($transaction);
            self::fail('It was sent.');
        } catch (UnresolvedContextException) {
        }
        self::assertSame(TransactionState::Open, $transaction->state());
        QueryContext::with('user', 'urn:b', null, static fn() => Person::create(['bestFriend' => $user])->exec($transaction));
        $transaction->commit();
        self::assertSame(['ping', 'beginTransaction', 'createQuery', 'commit'], array_map(static fn(array $request) => basename($request['path']), $this->server->requests()));
    }
}
