<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\LinkedException;
use Linked\Exception\ValidationException;
use Linked\Graph\Content;
use Linked\Graph\DraftGraph;
use Linked\Node;
use Linked\Query\BooleanExpression;
use Linked\Query\Expr;
use Linked\Query\FieldSet;
use Linked\Query\GroupedSelect;
use Linked\Query\One;
use Linked\Query\QueryContext;
use Linked\Query\Select;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\Declared;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\PlainString;
use Linked\Tests\Fixtures\Weighed;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** An error says which shape and property it is about, and what to write instead. */
final class MistakesTest extends TestCase
{
    #[Test]
    #[DataProvider('mistakes')]
    public function the_message_helps(\Closure $mistake, string ...$says): void
    {
        try {
            QueryContext::with('user', 'urn:user', Person::class, static fn(): mixed => $mistake());
        } catch (LinkedException $error) {
            foreach ($says as $part) {
                self::assertStringContainsString($part, $error->getMessage());
            }

            return;
        }
        self::fail('Nothing was thrown.');
    }

    /** PHP itself refuses null for a text; the query is never made. */
    #[Test]
    public function a_text_that_is_missing_does_not_match_everything(): void
    {
        foreach (['contains', 'startsWith', 'endsWith', 'before', 'after', 'concat', 'matches'] as $method) {
            try {
                Person::deleteWhere(static function ($p) use ($method): BooleanExpression {
                    $result = self::call($p->name, $method, null);

                    return $result instanceof BooleanExpression ? $result : throw new \LogicException($method . ' took null.');
                });
                self::fail($method . ' took null.');
            } catch (\TypeError $error) {
                self::assertStringContainsString($method . '()', $error->getMessage());
            }
        }
    }

    /** @return iterable<string, array{\Closure, string, 2?: string}> */
    public static function mistakes(): iterable
    {
        yield 'a typing error' => [static fn() => Person::select(static fn($p) => self::read($p, 'nmae')), 'Person has no property "nmae"', 'name, hobby, nickNames'];
        yield 'a typing error after a dot' => [static fn() => Person::select(static fn($p) => self::read($p->friends, 'nmae')), 'Person has no property "nmae"'];
        yield 'a method of another datatype' => [static fn() => Person::select(static fn($p) => self::call($p->birthDate, 'plus', 1)), 'Person.birthDate (a date) has no method plus()', 'year()'];
        yield 'a method on many nodes' => [static fn() => Person::select(static fn($p) => self::call($p->friends, 'plus', 1)), 'Person.friends (many of Person) has no method plus()', 'some()'];
        yield 'a method of another library' => [static fn() => self::call(Person::select(fn($p) => $p->name), 'get'), 'has no method get()', 'exec()'];
        yield 'a property of a sub-shape' => [static fn() => Person::select(static fn($p) => self::read($p->pets, 'guardDogLevel')), 'Pet has no property "guardDogLevel"'];
        yield 'a property of a class relation' => [static fn() => Article::select(static fn($a) => self::read($a->topics, 'name')), '->as(Topic::class)'];
        yield 'a name returned from the closure' => [static fn() => Person::select(static fn($p) => 'name'), 'Return $p->name'];
        yield 'some fields named and some not' => [static fn() => Person::select(static fn($p) => [$p->name, 'n' => $p->friends->size()]), 'Name them all, or none'];
        yield 'a field called id' => [static fn() => Person::select(static fn($p) => ['id' => $p->name]), 'cannot be called "id"'];
        yield 'a field called id, of related nodes' => [static fn() => Person::select(static fn($p) => $p->friends->select(fn($f) => ['id' => $f->name])), 'cannot be called "id"'];
        yield 'a text for a number, in data' => [static fn() => Weighed::create(['weight' => 'heavy'])->toJson(), 'Weighed.weight takes a number, not "heavy"'];
        yield 'a text for a number' => [static fn() => Metric::select()->where(static fn($m) => $m->count->equals('7')), 'Metric.count', 'takes a number, not "7"']; // @phpstan-ignore argument.type
        yield 'a text for a number, in a list' => [static fn() => Metric::select()->where(static fn($m) => $m->count->oneOf([7, '8'])), 'takes a number, not "8"']; // @phpstan-ignore argument.type
        yield 'a number for a text' => [static fn() => Person::select()->where(static fn($p) => $p->name->gt(7)), 'takes a string, not int'];
        yield 'a text for one of many numbers' => [static fn() => Metric::select()->where(static fn($m) => $m->scores->equals('high')), 'takes a number, not "high"']; // @phpstan-ignore argument.type
        yield 'a text for a boolean' => [static fn() => Person::select()->where(static fn($p) => $p->isRealPerson->equals('yes')), 'takes true or false, not "yes"']; // @phpstan-ignore argument.type
        yield 'nothing to compare with, in a delete' => [static fn() => Person::deleteWhere(static fn($p) => $p->name->equals(null)), 'does not take null'];
        yield 'nothing in a list, in a delete' => [static fn() => Person::deleteWhere(static fn($p) => $p->name->oneOf([null])), 'does not take null']; // @phpstan-ignore argument.type
        yield 'no node to compare with, in a delete' => [static fn() => Person::deleteWhere(static fn($p) => $p->bestFriend->equals(null)->not()), 'does not take null'];
        yield 'nothing for one of many, in a delete' => [static fn() => Person::deleteWhere(static fn($p) => $p->friends->equals(null)), 'does not take null'];
        yield 'an empty IRI to compare with' => [static fn() => Person::deleteWhere(static fn($p) => $p->bestFriend->equals(new Node(''))), 'empty text as its IRI'];
        yield 'an empty IRI to delete' => [static fn() => Person::delete(''), 'empty text as its IRI'];
        yield 'an empty IRI to change' => [static fn() => Person::update(['name' => 'Moa'])->for(''), 'empty text as its IRI'];
        yield 'the name another library has' => [static fn() => Person::select(static fn($p) => self::call($p->name, 'eq', 'Moa')), 'Write equals().'];
        yield 'a long name of core' => [static fn() => Metric::select(static fn($m) => self::call($m->count, 'greaterThan', 1)), 'Write gt().'];
        yield 'writing in a query' => [static fn() => Person::select(static function ($p) {
            self::write($p);
            return $p->name;
        }), '"name" cannot be set'];
        yield 'null in a condition' => [static fn() => Metric::select(fn($p) => $p->count)->where(fn($p) => $p->count->equals(null)), 'isNotDefined()'];
        yield 'a condition that is no condition' => [static fn() => self::call(Metric::select(fn($p) => $p->count), 'where', static fn() => true), 'needs a condition', 'it got bool'];
        yield 'a method on the literals of many nodes' => [static fn() => Person::select(static fn($p) => ['x' => self::call($p->friends->name, 'contains', 'a')]), 'Person.name (many literals) has no method contains()', '$p->friends->some(fn ($x) => $x->name->contains(…))'];
        yield 'a loop over nodes' => [static function () {
            Person::select(static fn($p) => iterator_to_array($p->friends));
        }, 'Person.friends (many of Person) cannot be looped over', '->select(…)'];
        yield 'a loop over literals' => [static fn() => Person::select(static fn($p) => iterator_to_array($p->nickNames)), 'cannot be looped over'];
        yield 'a loop over a value' => [static fn() => Person::select(static fn($p) => iterator_to_array($p->name)), 'cannot be looped over'];
        yield 'a loop over a list' => [static fn() => Article::select(static fn($a) => iterator_to_array($a->keywords)), 'Article.keywords is an ordered list'];
        yield 'a loop over a sub-select' => [static fn() => Person::select(static fn($p) => iterator_to_array($p->friends->select(fn($p) => $p->name))), 'cannot be looped over'];
        yield 'a loop over a context' => [static fn() => iterator_to_array(QueryContext::get('user', Person::class)->friends), 'cannot be looped over'];
        yield 'a loop over a query' => [static fn() => iterator_to_array(Person::select(fn($p) => $p->name)), 'Send it first: ->exec()'];
        yield 'a filter in nested fields' => [static fn() => FieldSet::for(Person::class, ['bestFriend' => FieldSet::for(Person::class, static fn($p) => $p->friends->where(static fn($f) => $f->name->equals('a'))->name)]), 'Only properties can be nested under "bestFriend"'];
        yield 'two selections of one relation, each with a limit' => [static fn() => FieldSet::merge([
            FieldSet::for(Person::class, static fn($p) => $p->friends->select(static fn($f) => $f->name)->limit(1)),
            FieldSet::for(Person::class, static fn($p) => $p->friends->select(static fn($f) => $f->hobby)->limit(2)),
        ]), 'both select of "friends", with another order, limit or offset'];
        yield 'an update of everyone with nodes' => [static fn() => self::call(Person::update(['name' => 'Moa']), 'forAll', []), 'takes no nodes', '->oneOf($nodes)'];
        yield 'a shared end of the node around' => [static fn() => Person::select(static fn($p) => $p->friends->select(static fn($f) => $p->name->sharedAs('x'))), 'has no place on "name" of the node around'];
        yield 'a shared end that is counted' => [static fn() => Person::select(static fn($p) => $p->friends->sharedAs('x')->size()), 'the size of "friends" goes on from it'];
        yield 'a shared end of what is computed' => [static fn() => Person::select(static fn($p) => $p->name->ucase()->sharedAs('x')), 'only a property has an end to share'];
        yield 'a shared end of a list' => [static fn() => FieldSet::for(Article::class, ['keywords as x']), 'is an ordered list'];
        yield 'a shared end without a name' => [static fn() => FieldSet::for(Person::class, ['hobby as ']), 'needs a name'];
        yield 'as() on a literal' => [static fn() => Person::select(static fn($p) => self::call($p->name, 'as', 'x')), 'Write sharedAs().'];
        yield 'null for every node' => [static fn() => Person::select(static fn($p) => $p->name)->forAll(null), 'for nobody, give an empty list'];
        yield 'a node of another query' => [static function () {
            $other = null;
            Person::select(static function ($p) use (&$other) {
                $other = $p;

                return $p->name;
            });
            self::assertInstanceOf(One::class, $other);

            return Person::select(static fn($p) => $p->name)->where(static fn($p) => $p->bestFriend->equals($other))->toJson();
        }, 'A node is of another query'];
        yield 'a longer path of a context' => [static fn() => Person::select(static fn($p) => QueryContext::get('user', Person::class)->bestFriend->name), 'only the properties of the context itself can', 'Set another context'];
        yield 'a filtered count in a condition' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->friends->where(static fn($f) => $f->name->equals('a'))->size()->gt(1)), 'filtered path "friends"', 'right before some()'];
        yield 'an order of a sub-select further on' => [static fn() => Person::select(static fn($p) => $p->friends->select(fn($p) => $p->name)->orderBy(fn($p) => $p->bestFriend->name)), 'properties of its own nodes'];
        yield 'a negative limit' => [static fn() => Person::select(fn($p) => $p->name)->limit(-1), 'limit() takes a number of 0 or more'];
        yield 'a negative offset' => [static fn() => Person::select(static fn($p) => $p->friends->select(fn($p) => $p->name)->offset(-1)), 'offset() takes a number of 0 or more'];
        yield 'an unknown direction' => [static fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name, 'down'), 'ASC or DESC, not "down"'];
        yield 'data without names' => [static fn() => Person::create(['Moa'])->toJson(), "['name' => …]"]; // @phpstan-ignore argument.type
        yield 'NAN' => [static fn() => Metric::select(fn($p) => $p->count)->where(fn($p) => $p->count->equals(\NAN)), 'Metric.count (a number)'];
        yield 'an empty name' => [static fn() => Person::select(static fn($p) => ['' => $p->name]), 'cannot have an empty name'];
        yield 'two nodes to update' => [static fn() => Person::update(['name' => 'Moa'])->for('urn:a')->for('urn:b'), 'already says which nodes to change'];
        yield 'one node to update, then all' => [static fn() => Person::update(['name' => 'Moa'])->for('urn:a')->forAll(), 'already says which nodes to change'];
        yield 'all nodes to update, then one' => [static fn() => Person::update(['name' => 'Moa'])->forAll()->for('urn:a'), 'already says which nodes to change'];
        yield 'all nodes to update, twice' => [static fn() => Person::update(['name' => 'Moa'])->forAll()->forAll(), 'already says which nodes to change'];
        yield 'two nodes to upsert' => [static fn() => Person::upsert(['name' => 'Moa'])->for('urn:a')->for('urn:b'), 'already says which nodes to change'];
        yield 'nodes to delete, then others' => [static fn() => Person::delete('urn:a')->nodes('urn:b'), 'already says which nodes to delete'];
        yield 'nodes to delete, then all' => [static fn() => Person::delete('urn:a')->all(), 'already says which nodes to delete'];
        yield 'all nodes to delete, then some' => [static fn() => Person::deleteAll()->nodes('urn:a'), 'already says which nodes to delete'];
        yield 'a number for a string without a datatype' => [static fn() => PlainString::create(['text' => 5])->toJson(), 'PlainString.text takes a string, not 5'];
        yield 'the number of values of a context' => [static fn() => self::call(QueryContext::get('user', Person::class)->friends, 'count'), 'the context "user" has no method count()'];
        yield 'the number of values of a context as a field' => [static fn() => Person::select(static fn($p) => ['n' => QueryContext::get('user', Person::class)->friends->size()]), 'cannot be selected or sorted by'];
        yield 'content of another type' => [static fn() => self::call(Content::class, 'of', ['text' => '', 'mediaType' => 'text/plain']), 'text/turtle or application/n-triples'];
        yield 'an empty patch' => [static fn() => self::call(DraftGraph::class, 'patchContent', 'urn:g', []), 'needs what to insert'];
        yield 'a patch of something else' => [static fn() => self::call(DraftGraph::class, 'patchContent', 'urn:g', ['add' => Content::turtle('')]), "['insert' =>"];
        yield 'a loop as a set of nodes' => [static fn() => Person::create(['friends' => (static fn() => yield new Node('urn:a'))()])->toJson(), 'Person.friends does not take Generator'];
        yield 'an answer that is no number' => [static fn() => Person::count(new RecordingDataset('"many"')), 'A count is a number of 0 or more'];
        yield 'no dataset' => [static fn() => Person::count(), 'LinkedStorage::setDefaultDataset($dataset)'];
    }

    #[Test]
    public function a_validation_error_tells_everything_at_once(): void
    {
        try {
            Declared::create(['integer' => 'x', 'colour' => 'green'])->toJson();
            self::fail('Nothing was thrown.');
        } catch (ValidationException $error) {
            self::assertSame([
                'Declared.integer takes a whole number, not "x".',
                'Declared.colour must be one of "red", "blue".',
                'Declared.string is required, and not given.',
                'Declared.tags is required, and not given.',
            ], $error->violations);
        }
    }

    /** So that a transaction it is sent in hears of it. */
    #[Test]
    public function wrong_data_is_refused_when_the_query_is_sent(): void
    {
        $wrong = Declared::create(['colour' => 'green'])->withId('urn:a');
        $line = __LINE__ - 1;
        $dataset = new RecordingDataset();
        foreach ([static fn() => $wrong->exec($dataset), static fn() => $wrong->toJson()] as $send) {
            try {
                $send();
                self::fail('Nothing was thrown.');
            } catch (ValidationException $error) {
                self::assertContains([__FILE__, $line], array_map(static fn(array $frame) => [$frame['file'] ?? '', $frame['line'] ?? 0], $error->getTrace()));
            }
        }
        self::assertSame([], $dataset->sent);
        self::assertStringContainsString('"Moa"', Person::update(['nmae' => 'Moa'])->set(['name' => 'Moa'])->for('urn:a')->toJson());

        $this->expectExceptionMessage('has no property "nmae"');
        DraftGraph::update(['nmae' => 'x'])->for('urn:g')->replaceContent(Content::turtle(''))->toJson();
    }

    #[Test]
    public function having_is_given_the_field(): void
    {
        self::assertStringContainsString('"having":[">",["count",{"@path":""}],1]', self::grouped()->having('n', static fn($n) => $n->gt(1))->toJson());
    }

    private static function grouped(): GroupedSelect
    {
        return Select::of(Metric::class)->select(static fn($m) => ['count' => $m->count, 'n' => Expr::count()])->groupBy('count');
    }

    /** Mistakes that PHPStan would find in this file are made where it cannot see them. */
    private static function read(object $target, string $property): mixed
    {
        return $target->{$property};
    }

    private static function write(object $target): void
    {
        $write = static fn(string $property) => $target->{$property} = 'x';
        $write('name');
    }

    private static function call(object|string $target, string $method, mixed ...$arguments): mixed
    {
        \assert(\is_callable([$target, $method]));

        return [$target, $method](...$arguments);
    }
}
