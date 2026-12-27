<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Exception\QueryException;
use Linked\Exception\ResultException;
use Linked\Exception\ShapeException;
use Linked\Exception\ValidationException;
use Linked\Query\Expr;
use Linked\Query\Query;
use Linked\Result\Row;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Booking;
use Linked\Tests\Fixtures\FieldNotes\Field;
use Linked\Tests\Fixtures\FieldNotes\Span;
use Linked\Tests\Fixtures\Refused\TypedInteger;
use Linked\Tests\Fixtures\Refused\TypedWithoutDatatype;
use Linked\TypedLiteral;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Literals of a datatype that PHP has no value for. The JSON of the queries is in `Corpus/cases/values.typed-literals.php`. */
final class TypedLiteralTest extends TestCase
{
    #[Test]
    public function it_keeps_its_text_and_datatype(): void
    {
        $code = new TypedLiteral('', 'x:not expanded');

        self::assertSame('', (string) $code);
        self::assertSame('x:not expanded', $code->datatype);
        self::assertSame('{"@value":"A-1","@type":"https://example.org/field/code"}', json_encode(new TypedLiteral('A-1', Field::code), \JSON_UNESCAPED_SLASHES));
        self::assertTrue((new TypedLiteral('1..5', Field::span))->isSameAs(new Span('1..5')));
        self::assertFalse((new TypedLiteral('1..5', Field::span))->isSameAs(new TypedLiteral('1..5', Field::code)));
    }

    /** @return iterable<string, array{Query, string}> */
    public static function conditions(): iterable
    {
        $a = new TypedLiteral('A', 'urn:t');
        $json = '{"@value":"A","@type":"urn:t"}';
        $names = Booking::select(static fn($b) => $b->name);
        yield 'greater' => [$names->where(static fn($b) => $b->code->gt($a)), '"where":{"code":{">":' . $json . '}}'];
        yield 'none of' => [$names->where(static fn($b) => $b->code->notOneOf([$a])), '"where":{"code":{"notOneOf":[' . $json . ']}}'];
        yield 'the least' => [$names->where(static fn($b) => $b->code->min()->equals($a)), '"where":["=",["min",{"@path":"code"}],' . $json . ']'];
        yield 'a set' => [$names->where(static fn($b) => $b->breaks->equals(new Span('1..5'))), '"where":{"breaks":{"@value":"1..5","@type":"https://example.org/field/span"}}'];
        yield 'in Expr' => [Booking::select(static fn($b) => ['x' => Expr::firstDefined($b->code, $a)]), '"value":["COALESCE",{"@path":"code"},' . $json . ']'];
    }

    #[Test]
    #[DataProvider('conditions')]
    public function it_is_written_wherever_a_value_is(Query $query, string $part): void
    {
        self::assertStringContainsString($part, $query->toJson());
    }

    /** @return iterable<string, array{string, string}> */
    public static function answers(): iterable
    {
        yield 'as the wire writes literals' => ['{"@value":"A-1","@type":"https://example.org/field/code"}', 'A-1'];
        yield 'as a data server does' => ['{"lexical":"A-1","datatype":"https://example.org/field/code"}', 'A-1'];
        yield 'as a text' => ['"A-1"', 'A-1'];
    }

    #[Test]
    #[DataProvider('answers')]
    public function it_is_read(string $answer, string $text): void
    {
        $row = self::answer('{"id":"urn:b","name":"Hall","code":' . $answer . '}');

        self::assertInstanceOf(TypedLiteral::class, $row->code);
        self::assertSame([$text, Field::code->value], [$row->code->value, $row->code->datatype]);
        self::assertSame(['id' => 'urn:b', 'name' => 'Hall', 'code' => ['@value' => $text, '@type' => Field::code->value]], $row->jsonSerialize());
    }

    #[Test]
    public function an_answer_that_is_no_literal_is_refused(): void
    {
        foreach (['5', '{"@value":"A-1"}', '{"@value":5,"@type":"urn:t"}', '{"@value":"A","@type":""}', '{"@value":"A","@type":"urn:t","x":1}', '["A"]'] as $answer) {
            try {
                self::answer('{"id":"urn:b","name":"Hall","code":' . $answer . '}');
            } catch (ResultException $error) {
                self::assertSame('code', $error->field, $answer);
                continue;
            }
            self::fail($answer . ' was read.');
        }
    }

    /** @return iterable<string, array{\Closure(): Query, string}> */
    public static function writes(): iterable
    {
        yield 'another datatype than the property has' => [static fn() => Booking::update(['code' => new Span('1..5')])->forAll(), 'field/code>, and was given one of <https://example.org/field/span>'];
        yield 'a text for a property with a datatype' => [static fn() => Booking::update(['code' => 'A-1'])->forAll(), 'takes a TypedLiteral'];
        yield 'for a text' => [static fn() => Article::update(['title' => new TypedLiteral('A', 'http://www.w3.org/2001/XMLSchema#string')])->forAll(), 'Article.title takes'];
    }

    /** @param \Closure(): Query $write */
    #[Test]
    #[DataProvider('writes')]
    public function a_property_takes_only_its_own_datatype(\Closure $write, string $says): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessageMatches('~' . preg_quote($says, '~') . '~');
        $write()->toJson();
    }

    #[Test]
    public function a_text_is_not_compared_with_it(): void
    {
        $this->expectException(QueryException::class);
        $this->expectExceptionMessageMatches('/takes a TypedLiteral, not "A-1"/');
        Booking::select(static fn($b) => $b->name)->where(static fn($b) => $b->code->equals('A-1')); // @phpstan-ignore argument.type (this is the mistake)
    }

    #[Test]
    public function a_property_has_to_name_its_datatype(): void
    {
        $this->expectException(ShapeException::class);
        $this->expectExceptionMessageMatches('/has to name its datatype/');
        Shapes::of(TypedWithoutDatatype::class);
    }

    #[Test]
    public function a_datatype_that_php_has_a_value_for_has_that_type(): void
    {
        $this->expectException(ShapeException::class);
        $this->expectExceptionMessageMatches('/its datatype <.*#integer> has another one/');
        Shapes::of(TypedInteger::class);
    }

    /** @return Row<Booking> */
    private static function answer(string $row): Row
    {
        $rows = Booking::select(static fn($b) => [$b->name, $b->code])->exec(new RecordingDataset('[' . $row . ']'));

        return $rows[0];
    }
}
