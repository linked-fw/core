<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\QueryException;
use Linked\Extension\ExtensionDatatype;
use Linked\Extension\QueryExtension;
use Linked\Extension\QueryExtensions;
use Linked\Model\Path;
use Linked\Query\BooleanExpression;
use Linked\Query\LiteralSet;
use Linked\Query\TypedExpression;
use Linked\RemoteDataset;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\FieldNotes\Booking;
use Linked\Tests\Fixtures\FieldNotes\Span;
use Linked\Tests\Fixtures\Untold;
use Linked\TypedLiteral;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Functions that a package adds. The JSON of the calls is in `Corpus/cases/extensions.calls.php`. */
final class ExtensionTest extends TestCase
{
    #[Test]
    public function an_answer_has_the_values_of_the_extension(): void
    {
        $row = Booking::select(static fn($b) => [$b->during, $b->breaks])
            ->exec(new RecordingDataset('[{"id":"urn:b","during":{"lexical":"1..5","datatype":"https://example.org/field/span"},"breaks":["2..3",{"@value":"nothing","@type":"https://example.org/field/span"}]}]'))[0];

        self::assertInstanceOf(Span::class, $row->during);
        self::assertSame('1..5', $row->during->value);
        self::assertSame('2..3', $row->breaks[0]->value);
        // One that it cannot read does not fail the others.
        self::assertSame(TypedLiteral::class, \get_class($row->breaks[1]));
        self::assertSame('nothing', $row->breaks[1]->value);
    }

    #[Test]
    public function an_extension_is_registered_again(): void
    {
        QueryExtensions::register(new QueryExtension('tally', functions: ['one' => 'urn:tally:one'], datatypes: [new ExtensionDatatype('urn:tally', Tally::class)]));
        QueryExtensions::register(new QueryExtension('tally', aggregates: ['two' => 'urn:tally:two'], datatypes: [new ExtensionDatatype('urn:tally', Tally::class)]));

        self::assertSame(['two'], array_keys(QueryExtensions::all()['tally']->aggregates));
        self::assertFalse(QueryExtensions::has('tally.one'));
        self::assertTrue(QueryExtensions::has('tally.two'));
        self::assertSame(['https://example.org/field/whole'], QueryExtensions::all()['span']->functions['measure']->trailing);
    }

    #[Test]
    public function only_functions_that_are_registered_are_called(): void
    {
        $during = Shapes::of(Booking::class)->property('during');
        self::assertNotNull($during);
        $expression = new class (new Path([$during])) extends TypedExpression {
            public function gone(): BooleanExpression
            {
                return $this->call(BooleanExpression::class, 'span.gone');
            }
        };

        $this->expectException(QueryException::class);
        $this->expectExceptionMessageMatches('/no query extension that is registered has a function "span\.gone"/');
        $expression->gone();
    }

    #[Test]
    public function a_function_is_not_called_on_many_values(): void
    {
        $breaks = Shapes::of(Booking::class)->property('breaks');
        self::assertNotNull($breaks);
        $set = new class (new Path([$breaks]), $breaks->literalType) extends LiteralSet {
            public function measure(): TypedExpression
            {
                return $this->call(TypedExpression::class, 'span.measure');
            }
        };

        $this->expectException(QueryException::class);
        $this->expectExceptionMessageMatches('/Only an aggregate can be called on them all/');
        $set->measure();
    }

    #[Test]
    public function a_method_that_is_missing_for_want_of_a_datatype_says_so(): void
    {
        foreach (['tags', 'note'] as $name) {
            try {
                Untold::select(static fn($u) => $u->{$name}->hull()); // @phpstan-ignore method.notFound (this is the mistake)
            } catch (QueryException $error) {
                self::assertStringContainsString('has no method hull()', $error->getMessage());
                self::assertStringContainsString('name it: `datatype: …`', $error->getMessage());
                continue;
            }
            self::fail($name . ' has the method.');
        }
    }

    #[Test]
    public function it_goes_only_to_a_dataset_that_names_it(): void
    {
        $query = Booking::deleteWhere(static fn($b) => $b->during->measure()->gt(3));

        $this->expectException(QueryException::class);
        $this->expectExceptionMessageMatches("/needs 'span'/");
        $query->exec(new RemoteDataset('https://data.example.org'));
    }

    #[Test]
    public function a_select_is_not_sorted_by_an_aggregate_of_it(): void
    {
        $this->expectException(QueryException::class);
        Booking::select(static fn($b) => $b->name)->orderBy(static fn($b) => $b->during->hull());
    }

    #[Test]
    public function a_create_calls_none(): void
    {
        $this->expectException(QueryException::class);
        Booking::create(static fn($b) => ['during' => $b->during->widen(1)])->toJson();
    }
}
