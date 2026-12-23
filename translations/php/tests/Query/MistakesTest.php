<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\LinkedException;
use Linked\Exception\ValidationException;
use Linked\Query\Expr;
use Linked\Query\GroupedSelect;
use Linked\Query\NumberExpression;
use Linked\Query\Select;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\Declared;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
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
            $mistake();
        } catch (LinkedException $error) {
            foreach ($says as $part) {
                self::assertStringContainsString($part, $error->getMessage());
            }

            return;
        }
        self::fail('Nothing was thrown.');
    }

    /** @return iterable<string, array{\Closure, string, 2?: string}> */
    public static function mistakes(): iterable
    {
        yield 'a typing error' => [static fn() => Person::select(static fn($p) => self::read($p, 'nmae')), 'Person has no property "nmae"', 'name, hobby, nickNames'];
        yield 'a typing error after a dot' => [static fn() => Person::select('friends.nmae'), 'Person has no property "nmae"'];
        yield 'a method of another datatype' => [static fn() => Person::select(static fn($p) => self::call($p->birthDate, 'plus', 1)), 'Person.birthDate (a date) has no method plus()', 'year()'];
        yield 'a method on many nodes' => [static fn() => Person::select(static fn($p) => self::call($p->friends, 'plus', 1)), 'Person.friends (many of Person) has no method plus()', 'some()'];
        yield 'a method of another library' => [static fn() => self::call(Person::select('name'), 'get'), 'has no method get()', 'exec()'];
        yield 'a property of a sub-shape' => [static fn() => Person::select('pets.guardDogLevel'), 'Pet has no property "guardDogLevel"'];
        yield 'a property of a class relation' => [static fn() => Article::select(static fn($a) => self::read($a->topics, 'name')), '->as(Topic::class)'];
        yield 'a name returned from the closure' => [static fn() => Person::select(static fn($p) => 'name'), "use select('name')"];
        yield 'some fields named and some not' => [static fn() => Person::select(static fn($p) => [$p->name, 'n' => $p->friends->count()]), 'Name them all, or none'];
        yield 'writing in a query' => [static fn() => Person::select(static function ($p) {
            self::write($p);
            return $p->name;
        }), '"name" cannot be set'];
        yield 'an unknown operator' => [static fn() => Metric::select('count')->where('count', '~', 3), 'one of =, !='];
        yield 'nothing to compare with' => [static fn() => Metric::select('count')->where('count'), 'needs a value'];
        yield 'null in a condition' => [static fn() => Metric::select('count')->where('count', null), 'isNotDefined()'];
        yield 'a condition that is no condition' => [static fn() => self::call(Metric::select('count'), 'where', static fn() => true), 'needs a condition', 'it got bool'];
        yield 'an unknown direction' => [static fn() => Person::select('name')->orderBy('name', 'down'), 'ASC or DESC, not "down"'];
        yield 'data without names' => [static fn() => self::call(Person::class, 'create', ['Moa']), "['name' => …]"];
        yield 'NAN' => [static fn() => Metric::select('count')->where('count', \NAN), 'Metric.count (a number)'];
        yield 'an answer that is no JSON' => [static fn() => Person::select('name')->exec(new RecordingDataset('<html>')), 'did not answer with JSON'];
        yield 'an answer that is no number' => [static fn() => Person::count(new RecordingDataset('"many"')), 'answered a count with string'];
        yield 'no dataset' => [static fn() => Person::count(), 'Datasets::setDefault($dataset)'];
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
    public function having_takes_names_and_operators(): void
    {
        $byClosure = self::grouped()->having('n', static fn(NumberExpression $n) => $n->gt(1));

        self::assertSame($byClosure->toJson(), self::grouped()->having('n', '>', 1)->toJson());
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
