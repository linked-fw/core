<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Clear;
use Linked\Exception\QueryException;
use Linked\Graph\Content;
use Linked\Graph\DraftGraph;
use Linked\LinkedStorage;
use Linked\Node;
use Linked\Query\Condition;
use Linked\Query\Expr;
use Linked\Query\FieldSet;
use Linked\Query\One;
use Linked\Query\Query;
use Linked\Query\QueryContext;
use Linked\Query\Select;
use Linked\Query\Selectable;
use Linked\Query\Triples;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\Colour;
use Linked\Tests\Fixtures\Declared;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Section;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\NamedLikeMethods;
use Linked\Tests\Fixtures\People\Person;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** What the contract does not say, because it is about PHP: queries as values, short forms, datasets. */
final class QueriesTest extends TestCase
{
    protected function tearDown(): void
    {
        LinkedStorage::reset();
        QueryContext::clear();
    }

    #[Test]
    public function every_step_gives_a_new_query(): void
    {
        $all = Person::select(fn($p) => $p->name);
        $json = $all->toJson();
        $all->where(fn($p) => $p->name->equals('Moa'))->orderBy(fn($p) => $p->name)->limit(1)->minus(Person::class);

        self::assertSame($json, $all->toJson());

        $change = Person::update(['hobby' => 'Chess']);
        $one = $change->for('ex:p1');
        $change->forAll();
        self::assertStringContainsString('"mode":"for"', $one->toJson());
    }

    #[Test]
    public function a_condition_can_be_built_up(): void
    {
        $query = Person::select(fn($p) => $p->name);
        foreach (['name' => 'Moa', 'hobby' => 'Chess'] as $property => $value) {
            $query = $query->where(static fn($p) => $p->{$property}->equals($value));
        }

        self::assertStringEndsWith('"where":{"name":"Moa","hobby":"Chess"}}', $query->toJson());
    }

    #[Test]
    public function a_field_can_be_left_out_with_null(): void
    {
        $select = static fn(bool $detailed) => Person::select(static fn($p) => [$p->name, $detailed ? $p->hobby : null]);

        self::assertSame(Person::select(fn($p) => $p->name)->toJson(), $select(false)->toJson());
        self::assertSame(Person::select(fn($p) => [$p->name, $p->hobby])->toJson(), $select(true)->toJson());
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
        $length = FieldSet::for(Person::class, static fn($p) => ['a' => $p->name->strlen()]);
        $upper = FieldSet::for(Person::class, static fn($p) => ['b' => $p->name->ucase()]);

        self::assertSame($length->toJson(), FieldSet::merge([$length, $length])->toJson());
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('Select them in one closure');
        FieldSet::merge([$length, $upper]);
    }

    #[Test]
    public function an_enum_stands_for_its_value(): void
    {
        self::assertStringContainsString('"colour":"red"', Declared::create(['string' => 'a', 'tags' => ['x'], 'colour' => Colour::Red])->toJson());
        self::assertStringContainsString('{"colour":"blue"}', Declared::select(fn($p) => $p->string)->where(fn($p) => $p->colour->equals(Colour::Blue))->toJson());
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
        LinkedStorage::setDefaultDataset($dataset);

        self::assertSame(3, Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa'))->count());
        self::assertTrue(Person::exists('ex:p1'));
        self::assertSame('https://data.example.org/p1', Person::select(fn($p) => $p->name)->exec()[0]->iri());
        self::assertSame('https://data.example.org/p2', Person::create(['name' => 'Moa'])->exec()->iri());
        self::assertCount(4, $dataset->sent);
        self::assertSame(Person::select(fn($p) => $p->name)->toJson(), $dataset->sent[2]);
    }

    #[Test]
    public function a_dataset_given_to_the_call_goes_first(): void
    {
        LinkedStorage::setDefaultDataset($default = new RecordingDataset());
        Person::select(fn($p) => $p->name)->exec($given = new RecordingDataset());

        self::assertSame([], $default->sent);
        self::assertCount(1, $given->sent);
    }

    #[Test]
    public function a_query_about_no_node_is_not_sent(): void
    {
        $dataset = new RecordingDataset();

        self::assertNull(Person::select(fn($p) => $p->name)->for(null)->exec($dataset));
        self::assertFalse(Person::exists(null, $dataset));
        self::assertSame(0, Person::select(fn($p) => $p->name)->for(null)->count($dataset));
        self::assertNull(Person::select(fn($p) => $p->name)->for(QueryContext::get('user'))->exec($dataset));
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
    public function fields_named_by_numbers_are_in_the_order_of_core(): void
    {
        $names = static function (Query $query, string $where = '/"customKey":"([^"]*)"/'): array {
            preg_match_all($where, $query->toJson(), $matches);

            return $matches[1];
        };
        self::assertSame(
            ['2', '10', 'b', '01'],
            $names(Person::select(static fn($p) => ['b' => $p->name, '10' => $p->hobby, '01' => $p->birthDate, '2' => $p->isRealPerson])),
        );
        self::assertSame(['1', 'n'], $names(Person::select(static fn($p) => $p->friends->select(static fn($f) => ['n' => $f->name, '1' => $f->hobby]))));
        self::assertSame(['1', 'n'], $names(Person::select(static fn($p) => ['n' => Expr::count(), '1' => $p->hobby])->groupBy('1')));
    }

    #[Test]
    public function having_compares_a_key_as_it_is(): void
    {
        $having = static fn(Select $query, string|int|Node $value) => strstr($query->groupBy('k')->having('k', fn($k) => $k->equals($value))->toJson(), '"having"');
        $node = new Node('urn:a');

        self::assertSame('"having":{"sections":{"@id":"urn:a"}}}', $having(Article::select(static fn($a) => ['k' => $a->sections, 'n' => Expr::count()]), $node));
        self::assertSame('"having":{"topics":{"@id":"urn:a"}}}', $having(Article::select(static fn($a) => ['k' => $a->topics, 'n' => Expr::count()]), $node));
        self::assertSame('"having":{"$type":{"@id":"urn:a"}}}', $having(Article::select(static fn($a) => ['k' => $a->type(), 'n' => Expr::count()]), $node));
        self::assertSame('"having":{"tags":"x"}}', $having(Article::select(static fn($a) => ['k' => $a->tags, 'n' => Expr::count()]), 'x'));
    }

    #[Test]
    public function what_is_given_can_change_afterwards(): void
    {
        $date = new \DateTime('2020-01-01T00:00:00Z');
        $queries = [
            Person::select(fn($p) => $p->name)->where(fn($p) => $p->birthDate->lt($date)),
            Person::create(['birthDate' => $date]),
            Person::create(['friends' => [['birthDate' => $date]]]),
            Person::create(['bestFriend' => Person::node(['birthDate' => $date])]),
            Person::select(static fn($p) => ['x' => Expr::ifThen($p->name->isDefined(), $date, $p->birthDate)]),
        ];
        $description = Person::node(['birthDate' => $date]);
        $date->modify('+1 year');
        $queries[] = Person::create(['bestFriend' => $description]);

        foreach ($queries as $query) {
            self::assertStringContainsString('2020-01-01T00:00:00.000Z', $query->toJson());
            self::assertStringNotContainsString('2021', $query->toJson());
        }
    }

    #[Test]
    public function what_may_be_a_literal_compares_with_literals_and_nodes(): void
    {
        $where = static fn(string|int|Node $value) => strstr(Declared::select(fn($p) => $p->string)->where(fn($p) => $p->mixed->equals($value))->toJson(), '"where"');

        self::assertSame('"where":{"mixed":"x"}}', $where('x'));
        self::assertSame('"where":{"mixed":3}}', $where(3));
        self::assertSame('"where":{"mixed":{"@id":"urn:a"}}}', $where(new Node('urn:a')));
        self::assertSame(
            '"where":{"mixed":{"oneOf":["x",{"@id":"urn:a"}]}}}',
            strstr(Declared::select(fn($p) => $p->string)->where(fn($p) => $p->mixed->oneOf(['x', new Node('urn:a')]))->toJson(), '"where"'),
        );
        self::assertStringContainsString('"where":{"mixedMany":"x"}', Declared::select(fn($p) => $p->string)->where(fn($p) => $p->mixedMany->equals('x'))->toJson());
    }

    #[Test]
    public function triples_need_no_graph(): void
    {
        self::assertSame('{"kind":"triples","subject":"urn:a"}', Triples::forNode(new Node('urn:a'))->toJson());
    }

    #[Test]
    public function the_types_of_a_node_are_read_as_the_root_shape(): void
    {
        self::assertStringEndsWith('"fields":[{"$type":["label"]}]}', Person::select(static fn($p) => $p->type()->select(fn($p) => $p->label))->toJson());
        self::assertStringEndsWith(
            '"where":{"$type.some":{"label":"Person"}}}',
            Person::select(fn($p) => $p->name)->where(static fn($p) => $p->type()->some(static fn($t) => $t->label->equals('Person')))->toJson(),
        );
    }

    #[Test]
    public function boolean_properties_alone_join_as_in_core(): void
    {
        self::assertStringEndsWith(
            '"where":{"and":[{"@path":"isRealPerson"},{"@path":"bestFriend.isRealPerson"}]}}',
            Person::select(fn($p) => $p->name)->where(static fn($p) => $p->isRealPerson->and($p->bestFriend->isRealPerson))->toJson(),
        );
    }

    #[Test]
    public function an_expression_is_not_a_string(): void
    {
        $this->expectException(\Error::class);
        $this->expectExceptionMessage('could not be converted to string');

        // @phpstan-ignore encapsedStringPart.nonString (what PHP says to those who do not analyse)
        Person::select(fn($p) => $p->name)->where(static fn($p) => $p->name->equals("Hi {$p->hobby}"));
    }

    #[Test]
    public function a_generator_is_read_when_it_is_given(): void
    {
        $names = static function () {
            yield from ['Moa'];
            yield from ['Quinn'];
        };
        $query = Person::select(fn($p) => $p->name)->where(static fn($p) => $p->name->oneOf($names()));

        self::assertStringEndsWith('"where":{"name":{"oneOf":["Moa","Quinn"]}}}', $query->toJson());
        self::assertSame($query->toJson(), $query->toJson());
    }

    #[Test]
    public function a_patch_keeps_the_order_it_was_given_in(): void
    {
        $patch = DraftGraph::patchContent('urn:g', ['delete' => Content::turtle('b'), 'insert' => Content::turtle('a')]);

        self::assertStringEndsWith('"patch":{"delete":{"mediaType":"text/turtle","text":"b"},"insert":{"mediaType":"text/turtle","text":"a"}}}', $patch->toJson());
    }

    #[Test]
    public function properties_may_be_named_like_methods(): void
    {
        $names = ['count', 'where', 'equals', 'path', 'shape', 'context', 'value'];
        $fields = '"fields":["count","where","equals","path","shape","context","value"]}';

        self::assertStringEndsWith($fields, NamedLikeMethods::select(FieldSet::for(NamedLikeMethods::class, $names))->toJson());
        self::assertStringEndsWith($fields, NamedLikeMethods::select(static fn($n) => [$n->count, $n->where, $n->equals, $n->path, $n->shape, $n->context, $n->value])->toJson());
        self::assertStringEndsWith('"select.context"]}', NamedLikeMethods::select(static fn($n) => $n->select->context)->toJson());
        self::assertStringEndsWith(
            '"fields":[{"select":["path"]}],"where":{"and":[{"select.some":{"value":"x"}},{"count":1}]}}',
            NamedLikeMethods::select(static fn($n) => $n->select->select(static fn($m) => $m->path))
                ->where(static fn($n) => $n->select->some(static fn($m) => $m->value->equals('x'))->and($n->count->equals(1)))->toJson(),
        );
    }

    #[Test]
    public function long_and_deep_queries_are_written(): void
    {
        $many = range(1, 10_000);
        $texts = array_map(strval(...), $many);
        $nodes = array_map(static fn(int $i) => new Node("urn:$i"), $many);
        $steps = Person::select(fn($p) => $p->name);
        $data = ['name' => 'Moa'];
        foreach ($texts as $text) {
            $steps = $steps->where(fn($p) => $p->name->equals($text));
            $data = ['name' => 'Moa', 'bestFriend' => $data];
        }
        $chain = Person::select(fn($p) => $p->name)->where(static function ($p) use ($texts) {
            $condition = $p->hobby->equals('Chess')->not();
            foreach ($texts as $text) {
                $condition = $condition->or($p->name->equals($text));
            }

            return $condition;
        });

        self::assertSame(9_999, substr_count($steps->toJson(), '"and"'));
        self::assertSame(10_000, substr_count($chain->toJson(), '"or"'));
        self::assertSame(10_000, substr_count(Person::create($data)->toJson(), '"bestFriend"'));
        self::assertSame(10_000, substr_count(Person::create(['name' => 'Moa', 'friends' => $nodes])->toJson(), '"@id"'));
        self::assertStringContainsString('"10000"]', Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->oneOf($texts))->toJson());
    }

    #[Test]
    public function a_condition_on_a_class_relation_is_the_same_whether_its_shape_is_registered(): void
    {
        $query = static fn() => Article::select(fn($p) => $p->title)->where(static fn($a) => $a->topics->some(static fn($t) => $t->equals(new Node('urn:t'))))->toJson();

        foreach ([[Article::class], [Article::class, Topic::class]] as $registered) {
            self::assertStringEndsWith('"where":{"topics.as(Shape).some":{"":{"@id":"urn:t"}}}}', Shapes::with($registered, $query));
        }
    }

    #[Test]
    public function an_expression_is_no_name_and_no_id(): void
    {
        foreach ([
            static fn() => Person::select(static fn($p) => ["n {$p->name}" => $p->hobby]), // @phpstan-ignore encapsedStringPart.nonString
            static fn() => Person::update(static fn($p) => ['bestFriend' => new Node("urn:{$p->name}")]), // @phpstan-ignore encapsedStringPart.nonString
            static fn() => Person::update(static fn($p) => ['bestFriend' => ['id' => $p->name]]),
        ] as $write) {
            try {
                $write();
                self::fail('Nothing was thrown.');
            } catch (\Error|QueryException $error) {
                self::assertMatchesRegularExpression('/could not be converted to string|An id is an IRI/', $error->getMessage());
            }
        }
    }

    /** @param \Closure(int): mixed $nest */
    #[Test]
    #[DataProvider('nested')]
    public function what_is_nested_too_deep_is_refused_before_the_process_ends(\Closure $nest): void
    {
        $nest(10_000);
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('nested more than 20000 deep');
        $nest(30_000);
    }

    /** @return iterable<string, array{\Closure(int): mixed}> */
    public static function nested(): iterable
    {
        yield 'not()' => [static fn(int $times) => Person::select(fn($p) => $p->name)->where(static function ($p) use ($times) {
            $condition = $p->name->equals('Moa');
            for ($i = 0; $i < $times; ++$i) {
                $condition = $condition->not();
            }

            return $condition;
        })->toJson()];
        yield 'conditions after a quantifier' => [static fn(int $times) => Person::select(fn($p) => $p->name)->where(static function ($p) use ($times) {
            $condition = $p->friends->some(static fn($f) => $f->name->equals('Moa'))->and($p->name->equals('Moa'));
            for ($i = 0; $i < $times; ++$i) {
                $condition = $condition->and($p->name->equals('Moa'));
            }

            return $condition;
        })->toJson()];
        yield 'a grouped field' => [static fn(int $times) => Person::select(static function ($p) use ($times) {
            $count = Expr::count();
            for ($i = 0; $i < $times; ++$i) {
                $count = $count->plus(1);
            }

            return ['hobby' => $p->hobby, 'n' => $count];
        })->groupBy('hobby')->toJson()];
        yield 'some() in some()' => [static fn(int $times) => Person::select(fn($p) => $p->name)->where(static fn($p) => self::someOf($p, $times))->toJson()];
        yield 'select() in select()' => [static fn(int $times) => Person::select(static fn($p) => self::selectOf($p, $times))->toJson()];
        yield 'data in data' => [static function (int $times): string {
            $data = ['name' => 'Moa'];
            for ($i = 0; $i < $times; ++$i) {
                $data = ['name' => 'Moa', 'bestFriend' => $data];
            }

            return Person::create($data)->toJson();
        }];
    }

    /** @param One<Person> $person */
    private static function someOf(One $person, int $times): Condition
    {
        return $times === 0 ? $person->name->equals('Moa') : $person->friends->some(static fn($friend) => self::someOf($friend, $times - 1));
    }

    /** @param One<Person> $person */
    private static function selectOf(One $person, int $times): Selectable
    {
        return $times === 0 ? $person->name : $person->friends->select(static fn($friend) => self::selectOf($friend, $times - 1));
    }

    #[Test]
    public function a_property_of_the_outer_node_is_refused_where_nodes_are_changed(): void
    {
        $conditions = self::conditions(
            static fn($p) => $p->friends->some(static fn($f) => $f->name->equals($p->bestFriend->name)),
            static fn($p) => $p->friends->none(static fn($f) => $p->hobby->isDefined())->not()->and($p->name->equals('Moa')),
            static fn($p) => $p->friends->some(static fn($f) => $p->friends->some(static fn($g) => $g->name->equals('Moa'))),
            static fn($p) => $p->friends->some(static fn($f) => $f->friends->every(static fn($g) => $g->name->equals($f->name))),
            static fn($p) => $p->name->equals('Moa')->or($p->friends->some(static fn($f) => $p->friends->size()->gt(2))),
        );
        foreach ($conditions as $condition) {
            self::assertStringContainsString('"friends.', Person::select(fn($p) => $p->name)->where($condition)->toJson());
            foreach ([Person::deleteWhere(...), Person::update(['name' => 'Moa'])->where(...)] as $change) {
                try {
                    $change($condition);
                    self::fail('Nothing was thrown.');
                } catch (QueryException $error) {
                    self::assertStringContainsString('other nodes would be changed', $error->getMessage());
                }
            }
        }
        self::assertStringEndsWith(
            '"where":{"friends.some":{"friends.some":{"name":{"@path":"hobby"}}}}}',
            Person::deleteWhere(static fn($p) => $p->friends->some(static fn($f) => $f->friends->some(static fn($g) => $g->name->equals($g->hobby))))->toJson(),
        );
    }

    #[Test]
    public function the_outer_node_is_no_value_in_a_condition_on_related_nodes(): void
    {
        $selections = self::selections(
            static fn($p) => $p->friends->some(static fn($f) => $f->equals($p)),
            static fn($p) => $p->friends->some(static fn($f) => $f->bestFriend->equals($p->bestFriend)),
            static fn($p) => $p->friends->equals($p->bestFriend),
            static fn($p) => $p->friends->where(static fn($f) => $f->bestFriend->equals($p)),
        );
        foreach ($selections as $select) {
            try {
                Person::select($select);
                self::fail('Nothing was thrown.');
            } catch (QueryException $error) {
                self::assertStringContainsString('of Person) cannot compare with', $error->getMessage());
            }
        }
    }

    #[Test]
    public function two_fields_with_one_name_are_refused(): void
    {
        $asHobby = FieldSet::for(Person::class, static fn($p) => ['hobby' => $p->name]);
        foreach ([
            static fn() => $asHobby->add(['hobby']),
            static fn() => FieldSet::merge([$asHobby, FieldSet::for(Person::class, ['hobby'])]),
            static fn() => FieldSet::for(Person::class, [$asHobby, 'hobby']),
            static fn() => $asHobby->add(static fn($p) => ['hobby' => $p->name->strlen()]),
        ] as $select) {
            try {
                $select();
                self::fail('Nothing was thrown.');
            } catch (QueryException $error) {
                self::assertStringContainsString('Two fields of this selection of Person are called "hobby"', $error->getMessage());
            }
        }
        self::assertStringEndsWith('"fields":["name","name"]}', Person::select(fn($p) => [$p->name, $p->name])->toJson());
    }

    /**
     * @param \Closure(One<Person>): Condition ...$conditions
     *
     * @return array<\Closure(One<Person>): Condition>
     */
    private static function conditions(\Closure ...$conditions): array
    {
        return $conditions;
    }

    /**
     * @param \Closure(One<Person>): mixed ...$selections
     *
     * @return array<\Closure(One<Person>): mixed>
     */
    private static function selections(\Closure ...$selections): array
    {
        return $selections;
    }

    #[Test]
    public function an_empty_hash_of_a_graph_is_none(): void
    {
        $content = Content::turtle('a');
        foreach ([
            static fn(string $hash) => DraftGraph::replaceContent('urn:g', $content, $hash),
            static fn(string $hash) => DraftGraph::patchContent('urn:g', ['insert' => $content], $hash),
            static fn(string $hash) => DraftGraph::create(['id' => 'urn:g'])->withContent($content, $hash),
        ] as $write) {
            self::assertStringNotContainsString('contentHash', $write('')->toJson());
            self::assertStringContainsString('"contentHash":"0"', $write('0')->toJson());
        }
    }

    #[Test]
    public function only_a_context_without_a_value_takes_back_that_a_query_is_for_nobody(): void
    {
        $nobody = Person::select(fn($p) => $p->name)->for(null);

        self::assertStringEndsWith('"subject":{"@ctx":"nobody"},"one":true}', $nobody->for('urn:a')->for(QueryContext::get('nobody'))->toJson());
        self::assertStringEndsWith('"subject":"urn:a","one":true}', $nobody->for(QueryContext::get('nobody'))->for('urn:a')->toJson());
        self::assertStringEndsWith('"subject":"urn:a","one":true,"nullSubject":true}', $nobody->for('urn:a')->toJson());
        self::assertStringEndsWith('"subjects":["urn:a"],"nullSubject":true}', $nobody->forAll(['urn:a'])->toJson());
        self::assertStringEndsWith('"one":true,"nullSubject":true}', $nobody->for(QueryContext::get('nobody'))->for(null)->toJson());
    }
}
