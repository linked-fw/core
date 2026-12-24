<?php

declare(strict_types=1);

namespace Linked\Tests\Result;

use Linked\Exception\ResultException;
use Linked\Node;
use Linked\Query\Expr;
use Linked\Query\Query;
use Linked\Testing\RecordingDataset;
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
        yield 'nothing for a delete' => [Person::delete('urn:a'), 'null', 'deleted', 'something else'];
        yield 'an empty object for a delete' => [Person::delete('urn:a'), '{}', 'deleted', 'something else'];
        yield 'an object for the deleted nodes' => [Person::delete('urn:a'), '{"deleted":{"0":{"id":"urn:a"}},"count":1}', 'deleted', 'something else'];
        yield 'a delete without its count' => [Person::delete('urn:a'), '{"deleted":[{"id":"urn:a"}]}', 'count', 'something else'];
        yield 'another node deleted' => [Person::delete(['urn:a', 'urn:b']), '{"deleted":[{"id":"urn:c"}],"count":1}', 'deleted', '"urn:c"'];
        yield 'another node' => [Person::select(fn($p) => $p->name)->for('urn:a'), '{"id":"urn:b","name":"Moa"}', 'id', '"urn:b"'];
        yield 'a node that is not one of those' => [Person::select(fn($p) => $p->name)->forAll(['urn:a', 'urn:b']), '[{"id":"urn:a"},{"id":"urn:c"}]', 'id', '"urn:c"'];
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
