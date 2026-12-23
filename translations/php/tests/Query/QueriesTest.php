<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Clear;
use Linked\Datasets;
use Linked\Exception\QueryException;
use Linked\Node;
use Linked\Query\FieldSet;
use Linked\Query\QueryContext;
use Linked\Query\Triples;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\Colour;
use Linked\Tests\Fixtures\Declared;
use Linked\Tests\Fixtures\FieldNotes\Section;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** What the contract does not say, because it is about PHP: queries as values, short forms, datasets. */
final class QueriesTest extends TestCase
{
    protected function tearDown(): void
    {
        Datasets::setDefault(null);
        QueryContext::clear();
    }

    #[Test]
    public function every_step_gives_a_new_query(): void
    {
        $all = Person::select('name');
        $json = $all->toJson();
        $all->where('name', 'Moa')->orderBy('name')->limit(1)->minus(Person::class);

        self::assertSame($json, $all->toJson());

        $change = Person::update(['hobby' => 'Chess']);
        $one = $change->for('ex:p1');
        $change->forAll();
        self::assertStringContainsString('"mode":"for"', $one->toJson());
    }

    #[Test]
    public function the_short_form_of_where_is_the_closure(): void
    {
        self::assertSame(
            Metric::select('count')->where(static fn($m) => $m->count->gte(3))->andWhere(static fn($m) => $m->count->notEquals(5))->orWhere(static fn($m) => $m->count->oneOf([9]))->toJson(),
            Metric::select('count')->where('count', '>=', 3)->andWhere('count', '<>', 5)->orWhere('count', 'in', [9])->toJson(),
        );
    }

    #[Test]
    public function a_condition_can_be_built_up(): void
    {
        $query = Person::select('name');
        foreach (['name' => 'Moa', 'hobby' => 'Chess'] as $property => $value) {
            $query = $query->andWhere($property, $value);
        }

        self::assertStringEndsWith('"where":{"name":"Moa","hobby":"Chess"}}', $query->toJson());
    }

    #[Test]
    public function a_field_can_be_left_out_with_null(): void
    {
        $select = static fn(bool $detailed) => Person::select(static fn($p) => [$p->name, $detailed ? $p->hobby : null]);

        self::assertSame(Person::select('name')->toJson(), $select(false)->toJson());
        self::assertSame(Person::select('name', 'hobby')->toJson(), $select(true)->toJson());
    }

    #[Test]
    public function names_that_look_like_numbers_stay_names(): void
    {
        self::assertStringContainsString('{"name":{"customKey":"2020"}}', Person::select(static fn($p) => ['2020' => $p->name])->toJson());
    }

    #[Test]
    public function an_id_in_data_is_written_as_given(): void
    {
        $asGiven = Person::create(['name' => 'Moa', 'bestFriend' => ['id' => 'ex:jinx', 'name' => 'Jinx']])->withId('ex:moa');
        $expanded = Person::create(['name' => 'Moa', 'bestFriend' => ['id' => Node::of('ex:jinx'), 'name' => 'Jinx']])->withId(Node::of('ex:moa'));

        self::assertStringContainsString('{"__id":"ex:moa","name":"Moa","bestFriend":{"__id":"ex:jinx"', $asGiven->toJson());
        self::assertStringContainsString('{"__id":"https://data.example.org/moa","name":"Moa","bestFriend":{"__id":"https://data.example.org/jinx"', $expanded->toJson());
    }

    #[Test]
    public function computed_fields_of_two_sets_are_not_lost(): void
    {
        $length = FieldSet::of(Person::class, static fn($p) => ['a' => $p->name->length()]);
        $upper = FieldSet::of(Person::class, static fn($p) => ['b' => $p->name->upper()]);

        self::assertSame($length->toJson(), FieldSet::merge($length, $length)->toJson());
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('Select them in one closure');
        FieldSet::merge($length, $upper);
    }

    #[Test]
    public function an_enum_stands_for_its_value(): void
    {
        self::assertStringContainsString('"colour":"red"', Declared::create(['string' => 'a', 'tags' => ['x'], 'colour' => Colour::Red])->toJson());
        self::assertStringContainsString('{"colour":"blue"}', Declared::select('string')->where('colour', Colour::Blue)->toJson());
    }

    #[Test]
    public function a_required_property_is_cleared_only_on_purpose(): void
    {
        self::assertStringContainsString('{"heading":{"@unset":true}}', Section::update(['heading' => Clear::EvenIfRequired])->for('ex:s')->toJson());
    }

    #[Test]
    public function queries_go_to_the_default_dataset(): void
    {
        $dataset = new RecordingDataset('3', 'true', '[{"id":"https://data.example.org/p1"}]', '{"id":"https://data.example.org/p2"}');
        Datasets::setDefault($dataset);

        self::assertSame(3, Person::select('name')->where('name', 'Moa')->count());
        self::assertTrue(Person::exists('ex:p1'));
        self::assertSame([['id' => 'https://data.example.org/p1']], Person::select('name')->exec());
        self::assertSame(['id' => 'https://data.example.org/p2'], Person::create(['name' => 'Moa'])->exec());
        self::assertCount(4, $dataset->sent);
        self::assertSame(Person::select('name')->toJson(), $dataset->sent[2]);
    }

    #[Test]
    public function a_dataset_given_to_the_call_goes_first(): void
    {
        Datasets::setDefault($default = new RecordingDataset());
        Person::select('name')->exec($given = new RecordingDataset());

        self::assertSame([], $default->sent);
        self::assertCount(1, $given->sent);
    }

    #[Test]
    public function a_query_about_no_node_is_not_sent(): void
    {
        $dataset = new RecordingDataset();

        self::assertNull(Person::select('name')->for(null)->exec($dataset));
        self::assertFalse(Person::exists(null, $dataset));
        self::assertSame(0, Person::select('name')->for(null)->count($dataset));
        self::assertNull(Person::select('name')->for(QueryContext::get('user'))->exec($dataset));
        self::assertSame([], $dataset->sent);
    }

    #[Test]
    public function triples_are_sent_too(): void
    {
        $dataset = new RecordingDataset('[["urn:a","urn:b","urn:c"]]');

        self::assertTrue(Triples::forNode(new Node('urn:a'))->exists($dataset));
        self::assertCount(1, $dataset->sent);
    }

    #[Test]
    public function a_context_is_read_when_it_has_to_be(): void
    {
        $query = Person::select('name')->for(QueryContext::get('user'));
        $before = $query->toJson();
        QueryContext::set('user', Node::of('ex:p3'));

        self::assertStringContainsString('"subject":{"@ctx":"user"}', $before);
        self::assertStringContainsString('"subject":"https://data.example.org/p3"', $query->toJson());
        self::assertSame('https://data.example.org/p3', QueryContext::idOf('user'));
        QueryContext::clear('user');
        self::assertNull(QueryContext::idOf('user'));
    }
}
