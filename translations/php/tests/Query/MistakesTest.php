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
use Linked\Query\QueryContext;
use Linked\Query\Select;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\Declared;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Dog;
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
        yield 'a text for a number, in data' => [static fn() => Weighed::create(['weight' => 'heavy']), 'Weighed.weight takes a number, not "heavy"'];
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
        yield 'a count in a list' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->friends->size()->oneOf([1, 2])), 'oneOf()', '->equals(1)->or(…)'];
        yield 'a count as an argument' => [static fn() => Metric::select(fn($p) => $p->count)->where(static fn($m) => $m->count->gt($m->scores->size())), 'does not take a count', '$p->scores->size()'];
        yield 'a node in a computation' => [static fn() => Person::select(static fn($p) => ['x' => Expr::concat($p->bestFriend, 'x')]), 'write ->str()'];
        yield 'a node beside a computed value' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->bestFriend->str()->equals($p->bestFriend)), 'write ->str()'];
        yield 'a filter before preloadFor()' => [static fn() => Person::select(static fn($p) => $p->friends->where(static fn($f) => $f->name->equals('a'))->preloadFor(FieldSet::for(Person::class, ['name']))), 'would forget the where()'];
        yield 'a filter in nested fields' => [static fn() => FieldSet::for(Person::class, ['bestFriend' => FieldSet::for(Person::class, static fn($p) => $p->friends->where(static fn($f) => $f->name->equals('a'))->name)]), 'Only properties can be nested under "bestFriend"'];
        yield 'one path with two filters' => [static fn() => FieldSet::merge([
            FieldSet::for(Person::class, static fn($p) => $p->friends->where(static fn($f) => $f->name->equals('a'))->name),
            FieldSet::for(Person::class, static fn($p) => $p->friends->where(static fn($f) => $f->name->equals('b'))->name),
        ]), 'only the first would be kept'];
        yield 'a property of a context as a field' => [static fn() => Person::select(static fn($p) => QueryContext::get('user', Person::class)->name), 'context "user" cannot be selected'];
        yield 'an order of a sub-select further on' => [static fn() => Person::select(static fn($p) => $p->friends->select(fn($p) => $p->name)->orderBy(fn($p) => $p->bestFriend->name)), 'properties of its own nodes'];
        yield 'a negative limit' => [static fn() => Person::select(fn($p) => $p->name)->limit(-1), 'limit() takes a number of 0 or more'];
        yield 'a negative offset' => [static fn() => Person::select(static fn($p) => $p->friends->select(fn($p) => $p->name)->offset(-1)), 'offset() takes a number of 0 or more'];
        yield 'an unknown direction' => [static fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name, 'down'), 'ASC or DESC, not "down"'];
        yield 'data without names' => [static fn() => self::call(Person::class, 'create', ['Moa']), "['name' => …]"];
        yield 'NAN' => [static fn() => Metric::select(fn($p) => $p->count)->where(fn($p) => $p->count->equals(\NAN)), 'Metric.count (a number)'];
        yield 'a boolean property after a condition' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->name->equals('Moa')->and($p->isRealPerson)), '"isRealPerson" alone is no condition', '->equals(true)'];
        yield 'a boolean property after "or"' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->isRealPerson->not()->or($p->isRealPerson)), '->equals(true)'];
        yield 'a boolean property after a quantifier' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->friends->some(static fn($f) => $f->name->equals('Moa'))->and($p->isRealPerson)), '->equals(true)'];
        yield 'a boolean property before a quantifier' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->isRealPerson->or($p->friends->some(static fn($f) => $f->name->equals('Moa')))), '->equals(true)'];
        yield 'a boolean property negated' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => Expr::not($p->isRealPerson)), '->equals(true)'];
        yield 'a boolean property to choose by' => [static fn() => Person::select(static fn($p) => ['x' => Expr::ifThen($p->isRealPerson, 'a', 'b')]), '->equals(true)'];
        yield 'a boolean property of a context' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->name->equals('Moa')->and(QueryContext::get('user', Person::class)->isRealPerson)), '->equals(true)'];
        yield 'a cast inside a computed value' => [static fn() => Person::select(static fn($p) => ['x' => $p->name->strlen()->plus($p->firstPet->as(Dog::class)->guardDogLevel)]), 'read through as()', '->str()'];
        yield 'a cast in a list to compare with' => [static fn() => Person::select(static fn($p) => ['x' => $p->firstPet->as(Dog::class)->guardDogLevel->oneOf([$p->firstPet->as(Dog::class)->guardDogLevel])]), 'read through as()'];
        yield 'a computation with the count of a cast' => [static fn() => Person::select(static fn($p) => ['x' => $p->pets->as(Dog::class)->size()->plus(1)]), 'can be compared, not computed with'];
        yield 'a count compared with the count of a cast' => [static fn() => Person::select(static fn($p) => ['x' => $p->friends->size()->gt($p->pets->as(Dog::class)->size())]), 'read through as()'];
        yield 'a count behind a filter on the way' => [static fn() => Person::select(static fn($p) => $p->friends->where(static fn($f) => $f->name->equals('Moa'))->friends->size()), 'would forget the where()', '->select('];
        yield 'a count of literals behind a filter' => [static fn() => Person::select(static fn($p) => $p->friends->where(static fn($f) => $f->name->equals('Moa'))->nickNames->size()), 'would forget the where()'];
        yield 'an empty name' => [static fn() => Person::select(static fn($p) => ['' => $p->name]), 'cannot have an empty name'];
        yield 'a step in a transaction' => [static fn() => Person::select(fn($p) => $p->name)->inTransaction('t1')->limit(1), 'in transaction "t1"', 'finish the query first'];
        yield 'a count in a transaction' => [static fn() => Person::select(fn($p) => $p->name)->inTransaction('t1')->toCount(), 'finish the query first'];
        yield 'groups in a transaction' => [static fn() => Person::select(fn($p) => $p->name)->inTransaction('t1')->groupBy('name'), 'finish the query first'];
        yield 'a target in a transaction' => [static fn() => Person::update(['name' => 'Moa'])->inTransaction('t1')->for('urn:a'), 'finish the query first'];
        yield 'a property of a context without a value' => [static fn() => Person::select(fn($p) => $p->name)->where(static fn($p) => $p->name->equals(QueryContext::get('nobody', Person::class)->name)), 'has to have a value', "QueryContext::set('nobody', "];
        yield 'two nodes to update' => [static fn() => Person::update(['name' => 'Moa'])->for('urn:a')->for('urn:b'), 'already says which nodes to change'];
        yield 'one node to update, then all' => [static fn() => Person::update(['name' => 'Moa'])->for('urn:a')->forAll(), 'already says which nodes to change'];
        yield 'all nodes to update, then one' => [static fn() => Person::update(['name' => 'Moa'])->forAll()->for('urn:a'), 'already says which nodes to change'];
        yield 'all nodes to update, twice' => [static fn() => Person::update(['name' => 'Moa'])->forAll()->forAll(), 'already says which nodes to change'];
        yield 'two nodes to upsert' => [static fn() => Person::upsert(['name' => 'Moa'])->for('urn:a')->for('urn:b'), 'already says which nodes to change'];
        yield 'nodes to delete, then others' => [static fn() => Person::delete('urn:a')->nodes('urn:b'), 'already says which nodes to delete'];
        yield 'nodes to delete, then all' => [static fn() => Person::delete('urn:a')->all(), 'already says which nodes to delete'];
        yield 'all nodes to delete, then some' => [static fn() => Person::deleteAll()->nodes('urn:a'), 'already says which nodes to delete'];
        yield 'a number for a string without a datatype' => [static fn() => PlainString::create(['text' => 5]), 'PlainString.text takes a string, not 5'];
        yield 'the number of values of a context' => [static fn() => self::call(QueryContext::get('user', Person::class)->friends, 'count'), 'the context "user" has no method count()'];
        yield 'content of another type' => [static fn() => self::call(Content::class, 'of', ['text' => '', 'mediaType' => 'text/plain']), 'text/turtle or application/n-triples'];
        yield 'an empty patch' => [static fn() => self::call(DraftGraph::class, 'patchContent', 'urn:g', []), 'needs what to insert'];
        yield 'a patch of something else' => [static fn() => self::call(DraftGraph::class, 'patchContent', 'urn:g', ['add' => Content::turtle('')]), "['insert' =>"];
        yield 'a loop as a set of nodes' => [static fn() => Person::create(['friends' => (static fn() => yield new Node('urn:a'))()]), 'Person.friends does not take Generator'];
        yield 'an answer that is no number' => [static fn() => Person::count(new RecordingDataset('"many"')), 'A count is a number of 0 or more'];
        yield 'no dataset' => [static fn() => Person::count(), 'LinkedStorage::setDefaultDataset($dataset)'];
    }

    #[Test]
    public function a_validation_error_tells_everything_at_once(): void
    {
        try {
            Declared::create(['integer' => 'x', 'colour' => 'green']);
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
