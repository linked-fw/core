<?php

declare(strict_types=1);

namespace Linked\Tests\Result;

use Linked\Exception\QueryException;
use Linked\Exception\ResultException;
use Linked\Node;
use Linked\Query\Expr;
use Linked\Query\Query;
use Linked\Query\QueryContext;
use Linked\Result\Row;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Answers that are not what was asked are errors that name the field, and never an empty answer. */
final class AnswersTest extends TestCase
{
    /** @return iterable<string, array{Query, string, string, string}> */
    public static function misfits(): iterable
    {
        $names = Person::select(fn($p) => [$p->name, $p->nickNames, $p->friends]);
        yield 'an object for the rows' => [$names, '{}', '', 'an object'];
        yield 'an object with numbers for the rows' => [$names, '{"0":{"id":"urn:a"}}', '', 'an object'];
        yield 'nothing for the rows' => [$names, 'null', '', 'null'];
        yield 'an empty object for a row' => [$names, '[{}]', '', 'an object'];
        yield 'an empty object for literals' => [$names, '[{"id":"urn:a","nickNames":{}}]', 'nickNames', 'an object'];
        yield 'an object with numbers for literals' => [$names, '[{"id":"urn:a","nickNames":{"0":"a"}}]', 'nickNames', 'an object'];
        yield 'an object with numbers for nodes' => [$names, '[{"id":"urn:a","friends":{"0":{"id":"urn:b"}}}]', 'friends', 'an object'];
        yield 'an empty object for a text' => [$names, '[{"id":"urn:a","name":{}}]', 'name', 'an object'];
        $groups = Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby');
        yield 'a group without its count' => [$groups, '[{"hobby":"Chess"}]', 'n', 'null'];
        yield 'a group with nothing in it' => [$groups, '[{}]', 'n', 'null'];
        yield 'a count that is a text' => [$groups, '[{"hobby":"Chess","n":"2"}]', 'n', '"2"'];
        yield 'nothing for a delete' => [Person::delete('urn:a'), 'null', '', 'null'];
        yield 'an empty object for a delete' => [Person::delete('urn:a'), '{}', '', 'an object'];
        yield 'an object for the deleted nodes' => [Person::delete('urn:a'), '{"deleted":{"0":{"id":"urn:a"}},"count":1}', 'deleted', 'something else'];
        yield 'a delete without its count' => [Person::delete('urn:a'), '{"deleted":[{"id":"urn:a"}]}', 'count', 'something else'];
        yield 'another node deleted' => [Person::delete(['urn:a', 'urn:b']), '{"deleted":[{"id":"urn:c"}],"count":1}', 'deleted', '"urn:c"'];
        yield 'another node' => [Person::select(fn($p) => $p->name)->for('urn:a'), '{"id":"urn:b","name":"Moa"}', 'id', '"urn:b"'];
        yield 'a node that is not one of those' => [Person::select(fn($p) => $p->name)->forAll(['urn:a', 'urn:b']), '[{"id":"urn:a"},{"id":"urn:c"}]', 'id', '"urn:c"'];
        yield 'another node made' => [Person::create(['name' => 'Moa'])->withId('urn:a'), '{"id":"urn:b"}', 'id', '"urn:b"'];
        yield 'another node changed' => [Person::update(['name' => 'Moa'])->for('urn:a'), '{"id":"urn:b"}', 'id', '"urn:b"'];
        yield 'another node changed or made' => [Person::upsert(['name' => 'Moa'])->for('urn:a'), '{"id":"urn:b"}', 'id', '"urn:b"'];
        yield 'nothing for a new node' => [Person::create(['name' => 'Moa']), 'null', '', 'null'];
        yield 'nothing for a question' => [Person::select()->toAsk(), 'null', '', 'null'];
        yield 'a number for a question' => [Person::select()->toAsk(), '1', '', 'int'];
        $numbers = Metric::select(fn($m) => ['score' => $m->score, 'views' => $m->views, 'count' => $m->count, 'twice' => $m->score->times(2), 'least' => $m->score->min()]);
        yield 'more than a number can be' => [$numbers, '[{"id":"urn:a","score":1e400}]', 'score', 'INF'];
        yield 'less than a number can be' => [$numbers, '[{"id":"urn:a","count":-1e400}]', 'count', '-INF'];
        yield 'too much, computed' => [$numbers, '[{"id":"urn:a","twice":1e400}]', 'twice', 'INF'];
        yield 'too much, the least' => [$numbers, '[{"id":"urn:a","least":1e400}]', 'least', 'INF'];
        yield 'an integer that PHP does not have' => [$numbers, '[{"id":"urn:a","views":9223372036854775808}]', 'views', '9.2'];
        yield 'too much for anything' => [Person::select(fn($p) => ['x' => Expr::firstDefined($p->name, 1)]), '[{"id":"urn:a","x":1e400}]', 'x', 'INF'];
    }

    #[Test]
    #[DataProvider('misfits')]
    public function it_is_refused(Query $query, string $answer, string $field, string $shown): void
    {
        try {
            $query->exec(new RecordingDataset($answer));
            self::fail('It was read.');
        } catch (ResultException $error) {
            self::assertSame($field, $error->field, $error->getMessage());
            self::assertStringContainsString($shown, $error->getMessage());
        }
    }

    #[Test]
    public function a_row_stands_for_its_node(): void
    {
        $read = Person::select(fn($p) => [$p->name, $p->bestFriend->name, $p->friends])->exec(new RecordingDataset('[{"id":"urn:a","name":"Moa","bestFriend":{"id":"urn:b","name":"Jinx"},"friends":[{"id":"urn:c"}]}]'))[0];
        $made = Person::create(['name' => 'Moa'])->exec(new RecordingDataset('{"id":"urn:d","name":"Moa"}'));
        \assert($read->bestFriend !== null);
        foreach ([$read, $read->bestFriend, $read->friends[0], $made] as $row) {
            $node = new Node($row->iri());
            foreach ([
                static fn(Row|Node $it) => Person::select()->for($it),
                static fn(Row|Node $it) => Person::select()->forAll([$it]),
                static fn(Row|Node $it) => Person::select()->for($it)->toAsk(),
                static fn(Row|Node $it) => Person::select()->where(fn($p) => $p->bestFriend->equals($it)),
                static fn(Row|Node $it) => Person::select()->where(fn($p) => $p->friends->some(fn($f) => $f->oneOf([$it]))),
                static fn(Row|Node $it) => Person::create(['bestFriend' => $it, 'friends' => [$it]]),
                static fn(Row|Node $it) => Person::update(['friends' => ['add' => $it, 'remove' => [$it]]])->for($it),
                static fn(Row|Node $it) => Person::delete([$it]),
            ] as $query) {
                self::assertSame($query($node)->toJson(), $query($row)->toJson());
            }
        }
        self::assertSame(['urn:a', 'urn:b', 'urn:c', 'urn:d'], [$read->iri(), $read->bestFriend->iri(), $read->friends[0]->iri(), $made->iri()]);
    }

    #[Test]
    public function a_relation_takes_no_row_of_another_shape(): void
    {
        $dog = Dog::select(fn($d) => $d->guardDogLevel)->exec(new RecordingDataset('[{"id":"urn:rex","guardDogLevel":1}]'))[0];
        $person = Person::select(fn($p) => $p->name)->exec(new RecordingDataset('[{"id":"urn:moa","name":"Moa"}]'))[0];
        // A shape above or below may well be what the node is.
        self::assertStringContainsString('urn:rex', Person::create(['pets' => [$dog]])->toJson());
        self::assertStringContainsString('urn:moa', Employee::create(['bestFriend' => $person])->toJson());
        self::assertStringContainsString('urn:rex', Person::create(['bestFriend' => new Node($dog->iri())])->toJson());

        foreach ([
            fn() => Person::create(['bestFriend' => $dog]),
            fn() => Person::update(['friends' => ['add' => $dog]])->for('urn:a'),
            fn() => Person::create(['friends' => [$person, $dog]]),
            fn() => Person::create(['bestFriend' => QueryContext::get('pet', Dog::class)]),
        ] as $number => $write) {
            try {
                $write()->toJson();
                self::fail("Number $number was made.");
            } catch (QueryException $error) {
                self::assertStringContainsString('are of shape Person, and this node is a Dog', $error->getMessage());
            }
        }
    }

    #[Test]
    public function a_group_stands_for_no_node(): void
    {
        $group = Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->exec(new RecordingDataset('[{"hobby":"Chess","n":1}]'))[0];

        $this->expectException(ResultException::class);
        $this->expectExceptionMessage('stands for no node');
        Person::select()->for($group);
    }

    #[Test]
    public function a_property_that_was_added_to_is_not_null(): void
    {
        $row = Person::update(['name' => 'Moa', 'friends' => ['add' => [new Node('urn:b'), ['name' => 'Jinx']]]])
            ->for('urn:a')->exec(new RecordingDataset('{"id":"urn:a","name":"Moa","friends":{"added":[{"id":"urn:b"},{"id":"urn:c","name":"Jinx"}],"removed":[]}}'));

        self::assertSame('Moa', $row?->name);
        self::assertFalse(isset($row->friends));
        $change = $row->change('friends');
        self::assertInstanceOf(Row::class, $change->added[1]);
        self::assertSame('Jinx', $change->added[1]->name);
        self::assertSame([], $change->removed);
        self::assertSame(['added' => [['id' => 'urn:b'], ['id' => 'urn:c', 'name' => 'Jinx']], 'removed' => []], $row->toArray()['friends']);
        $this->expectException(ResultException::class);
        $this->expectExceptionMessage('Read the node again');
        self::assertSame([], $row->friends);
    }

    #[Test]
    public function an_update_of_many_nodes_has_no_row(): void
    {
        self::assertNull(Person::update(['name' => 'Moa'])->forAll()->exec(new RecordingDataset('{"id":"","name":"Moa"}')));
    }

    #[Test]
    public function a_group_without_a_value_is_one(): void
    {
        $query = Person::select(fn($p) => ['hobby' => $p->hobby, 'last' => $p->birthDate->max()])->groupBy('hobby');

        self::assertSame([['hobby' => null, 'last' => null]], array_map(static fn($row) => $row->toArray(), $query->exec(new RecordingDataset('[{}]'))));
    }

    #[Test]
    public function a_delete_that_names_no_nodes_has_none(): void
    {
        foreach (['null', '{"deleted":[],"count":0}'] as $answer) {
            self::assertSame([[], 0], [($result = Person::deleteAll()->exec(new RecordingDataset($answer)))->deleted, $result->count]);
        }
    }

    #[Test]
    public function the_recording_dataset_answers_with_the_nodes_it_was_asked_for(): void
    {
        $dataset = new RecordingDataset();
        $node = new Node('urn:moa');

        self::assertSame('urn:moa', Person::update(['name' => 'Moa'])->for($node)->exec($dataset)?->id);
        self::assertSame('urn:moa', Person::create(['name' => 'Moa'])->withId($node)->exec($dataset)->id);
        self::assertEquals([$node], Person::delete($node)->exec($dataset)->deleted);
    }
}
